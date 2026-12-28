import express from "express";
import mongoose from "mongoose";
import { z } from "zod";

import { CreatorProfile, ImagePost, Video, VideoAsset } from "../models/index.js";

import { Album, AlbumPurchase } from "../models/albums.js";
import adminAlbumsRouter from "./adminAlbums.js";
import { albumAccessInfo, requireAlbumAccess } from "../services/albumAccess.js";

import { canAccessAlbum } from "../services/albumAccess.js";

import { requireRole } from "../middleware/auth.js";
import { asyncRoute, HttpError } from "../lib/errors.js";

const router = express.Router();

const objectId = z.string().regex(/^[a-f0-9]{24}$/i);

const albumInput = z.object({
  title: z.string().trim().min(2).max(150),
  description: z.string().max(2000).default(""),

  accessType: z.enum(["FREE", "PREMIUM", "PAID", "PRIVATE"]),

  priceMinor: z.number().int().min(0).max(100000000),

  status: z.enum(["DRAFT", "PUBLISHED"]),

  imagePostIds: z.array(objectId).max(100).default([]),
  videoIds: z.array(objectId).max(100).default([]),
});

function fail(message, status = 400) {
  throw new HttpError(status, "ALBUM_ERROR", message);
}

function parseId(value) {
  if (!mongoose.isObjectIdOrHexString(value)) {
    fail("Invalid database ID.");
  }

  return value;
}

async function saveAlbum(req, res) {
  const creatorId = parseId(req.params.creatorId);
  const albumId = req.params.albumId ? parseId(req.params.albumId) : null;

  const data = albumInput.parse(req.body);

  const imageIds = [...new Set(data.imagePostIds)];
  const videoIds = [...new Set(data.videoIds)];

  if (data.status === "PUBLISHED" && !imageIds.length && !videoIds.length) {
    fail("Select at least one image post or video.");
  }

  if (data.accessType === "PAID" && data.priceMinor <= 0) {
    fail("Enter a valid album price.");
  }

  let saved;

  await mongoose.connection.transaction(async (session) => {
    const creator = await CreatorProfile.findOne({
      _id: creatorId,
      active: true,
    }).session(session);

    if (!creator) fail("Active model not found.", 404);

    let album = albumId
      ? await Album.findOne({
          _id: albumId,
          creatorId,
        }).session(session)
      : new Album({
          creatorId,
          createdBy: req.user._id,
        });

    if (!album) fail("Album not found.", 404);

    if (albumId) {
      const hasBuyers = await AlbumPurchase.exists({
        albumId,
        status: "PAID",
      }).session(session);

      if (hasBuyers) {
        fail("This album has purchases. Purchased content must be preserved.", 409);
      }
    }

    const available = {
      creatorId,

      status: "PUBLISHED",

      visibility: {
        $in: data.accessType === "FREE" ? ["FREE"] : ["FREE", "PREMIUM"],
      },

      $or: [{ albumId: null }, { albumId: album._id }],
    };

    const images = await ImagePost.find({
      ...available,
      _id: { $in: imageIds },
    }).session(session);

    const videos = await Video.find({
      ...available,
      _id: { $in: videoIds },
    }).session(session);

    if (images.length !== imageIds.length || videos.length !== videoIds.length) {
      fail("Selected media must be published, belong to this model and not be assigned to another album.");
    }

    if (data.accessType !== "FREE") {
      if (videos.some((v) => v.sourceType !== "CLOUD_UPLOAD")) {
        fail("Restricted albums require private cloud videos. Public Streamtape links are not secure.");
      }

      const assets = await VideoAsset.find({
        videoId: { $in: videoIds },
        kind: "source",
        storageKey: { $exists: true, $ne: "" },
      }).session(session);

      for (const video of videos) {
        const asset = assets.find((a) => String(a.videoId) === String(video._id));

        if (!asset || asset.playbackUrl) {
          fail("Select videos stored in private cloud storage.");
        }
      }
    }

    Object.assign(album, {
      title: data.title,
      description: data.description,
      accessType: data.accessType,
      priceMinor: data.accessType === "PAID" ? data.priceMinor : 0,
      status: data.status,
    });

    await album.save({ session });

    // Release media removed from the album.

    await ImagePost.updateMany(
      {
        albumId: album._id,
        _id: { $nin: imageIds },
      },
      {
        $set: { albumId: null },
      },
      { session },
    );

    await Video.updateMany(
      {
        albumId: album._id,
        _id: { $nin: videoIds },
      },
      {
        $set: { albumId: null },
      },
      { session },
    );

    // Assign selected media.

    await ImagePost.updateMany(
      {
        ...available,
        _id: { $in: imageIds },
      },
      {
        $set: { albumId: album._id },
      },
      { session },
    );

    await Video.updateMany(
      {
        ...available,
        _id: { $in: videoIds },
      },
      {
        $set: { albumId: album._id },
      },
      { session },
    );

    saved = album;
  });

  res.status(albumId ? 200 : 201).json({
    id: String(saved._id),
    message: "Album saved successfully.",
  });
}

// Create album

router.post("/admin/creators/:creatorId/albums", requireRole("ADMIN"), asyncRoute(saveAlbum));

// Edit album

router.patch("/admin/creators/:creatorId/albums/:albumId", requireRole("ADMIN"), asyncRoute(saveAlbum));

// List model albums

router.get(
  "/creators/:creatorId/albums",

  asyncRoute(async (req, res) => {
    const creatorId = parseId(req.params.creatorId);

    const admin = req.user?.role === "ADMIN";

    const creator = await CreatorProfile.exists({
      _id: creatorId,
      ...(admin ? {} : { active: true }),
    });

    if (!creator) fail("Model not found.", 404);

    const albums = await Album.find({
      creatorId,

      ...(admin
        ? {}
        : {
            status: "PUBLISHED",
            accessType: { $ne: "PRIVATE" },
          }),
    })
      .sort({ createdAt: -1 })
      .lean();

    const result = [];

    for (const album of albums) {
      const [images, videos, unlocked] = await Promise.all([
        ImagePost.find({
          creatorId,
          albumId: album._id,
        }).lean(),

        Video.find({
          creatorId,
          albumId: album._id,
        }).lean(),

        canAccessAlbum(req.user, album),
      ]);

      result.push({
        id: String(album._id),
        creatorId: String(album.creatorId),
        title: album.title,
        description: album.description,
        accessType: album.accessType,
        priceMinor: album.priceMinor,
        currency: album.currency,
        status: album.status,
        locked: !unlocked,

        imageCount: images.reduce((total, post) => total + post.images.length, 0),

        videoCount: videos.length,

        imagePostIds: admin ? images.map((p) => String(p._id)) : [],

        videoIds: admin ? videos.map((v) => String(v._id)) : [],
      });
    }

    res.set("Cache-Control", "private, no-store");
    res.json(result);
  }),
);

// Delete album without deleting its media

router.delete(
  "/admin/creators/:creatorId/albums/:albumId",
  requireRole("ADMIN"),

  asyncRoute(async (req, res) => {
    const creatorId = parseId(req.params.creatorId);
    const albumId = parseId(req.params.albumId);

    await mongoose.connection.transaction(async (session) => {
      const album = await Album.findOne({
        _id: albumId,
        creatorId,
      }).session(session);

      if (!album) fail("Album not found.", 404);

      const purchases = await AlbumPurchase.exists({
        albumId,
        status: "PAID",
      }).session(session);

      if (purchases) {
        fail("This purchased album cannot be deleted.", 409);
      }

      await ImagePost.updateMany({ albumId }, { $set: { albumId: null } }, { session });

      await Video.updateMany({ albumId }, { $set: { albumId: null } }, { session });

      await album.deleteOne({ session });
    });

    res.status(204).end();
  }),
);

router.use(adminAlbumsRouter);
export default router;
