import mongoose from "mongoose";

import { CreatorProfile, ImagePost, Video, VideoAsset, VideoProcessingJob, Favorite, Follow, WatchHistory, Subscription, SubscriptionPlan, AuditLog } from "../models/index.js";

import { Album, AlbumPurchase } from "../models/albums.js";

import { Homepage } from "../models/homepage.js";

import { HttpError } from "../lib/errors.js";

import { creatorFileTask, queueMediaCleanup } from "./mediaCleanup.js";

export async function deleteCreatorCascade(creatorId, actorId) {
  if (!mongoose.isObjectIdOrHexString(creatorId)) {
    throw new HttpError(400, "INVALID_ID", "Invalid creator ID.");
  }

  let result;

  await mongoose.connection.transaction(async (session) => {
    const creator = await CreatorProfile.findById(creatorId).session(session);

    if (!creator) {
      throw new HttpError(404, "NOT_FOUND", "Creator not found.");
    }

    const albums = await Album.find({
      creatorId,
    }).session(session);

    const albumIds = albums.map((a) => a._id);

    const protectedPurchases = await AlbumPurchase.exists({
      albumId: { $in: albumIds },
      status: { $in: ["PAID", "PENDING"] },
    }).session(session);

    const protectedSubscriptions = await Subscription.exists({
      creatorId,
      status: {
        $in: ["ACTIVE", "PENDING", "PAST_DUE"],
      },
    }).session(session);

    if (protectedPurchases || protectedSubscriptions) {
      throw new HttpError(409, "PROTECTED_CONTENT", "Resolve active memberships and paid or pending album purchases before deleting this creator.");
    }

    const posts = await ImagePost.find({
      creatorId,
    }).session(session);

    const videos = await Video.find({
      creatorId,
    }).session(session);

    if (videos.some((video) => ["UPLOADING", "PROCESSING", "PENDING"].includes(video.status))) {
      throw new HttpError(409, "UPLOAD_IN_PROGRESS", "Finish or resolve pending video uploads before deleting the creator.");
    }

    const videoIds = videos.map((v) => v._id);

    const assets = await VideoAsset.find({
      videoId: { $in: videoIds },
    }).session(session);

    const tasks = [
      creatorFileTask(creator.avatarUrl),
      creatorFileTask(creator.coverUrl),

      ...posts.flatMap((post) =>
        post.images.map((image) => ({
          provider: "LOCAL_IMAGE",
          storageKey: image.storageKey,
        })),
      ),

      ...assets
        .filter((asset) => asset.storageKey)
        .map((asset) => ({
          provider: "S3",
          storageKey: asset.storageKey,
        })),
    ];

    await queueMediaCleanup(tasks, session);

    await Favorite.deleteMany({ videoId: { $in: videoIds } }, { session });

    await WatchHistory.deleteMany({ videoId: { $in: videoIds } }, { session });

    await VideoProcessingJob.deleteMany({ videoId: { $in: videoIds } }, { session });

    await VideoAsset.deleteMany({ videoId: { $in: videoIds } }, { session });

    await ImagePost.deleteMany({ creatorId }, { session });

    await Video.deleteMany({ creatorId }, { session });

    await Album.deleteMany({ creatorId }, { session });

    await Follow.deleteMany({ creatorId }, { session });

    await SubscriptionPlan.updateMany({ creatorId }, { $set: { active: false } }, { session });

    await Homepage.deleteMany({ creatorId }, { session });

    await CreatorProfile.deleteOne({ _id: creatorId }, { session });

    await AuditLog.create(
      [
        {
          actorId,
          action: "creator.delete",
          targetType: "CreatorProfile",
          targetId: String(creatorId),
          metadata: {
            creatorName: creator.displayName,
            albums: albums.length,
            imagePosts: posts.length,
            videos: videos.length,
          },
        },
      ],
      { session },
    );

    result = {
      success: true,
      albumsDeleted: albums.length,
      imagePostsDeleted: posts.length,
      videosDeleted: videos.length,
      message: "Creator deleted. Storage cleanup scheduled.",
    };
  });

  return result;
}
