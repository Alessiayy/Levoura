import express from "express";
import mongoose from "mongoose";
import multer from "multer";
import sharp from "sharp";

import { CreatorProfile, ImagePost, Video, VideoAsset } from "../models/index.js";

import { Album, AlbumPurchase } from "../models/albums.js";

import { requireRole } from "../middleware/auth.js";

import { asyncRoute, HttpError } from "../lib/errors.js";

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
  },
});

function fail(message, status = 400) {
  throw new HttpError(status, "ALBUM_ERROR", message);
}

function validId(value) {
  if (!mongoose.isObjectIdOrHexString(value)) {
    fail("Invalid database ID.");
  }

  return value;
}

function receiveCover(req, res, next) {
  upload.single("cover")(req, res, (error) => {
    if (error) {
      return next(new HttpError(400, "INVALID_COVER", "Select one image, maximum 10 MB."));
    }

    next();
  });
}

// ADMIN: Upload album cover

router.post(
  "/admin/creators/:creatorId/albums/:albumId/cover",
  requireRole("ADMIN"),
  receiveCover,

  asyncRoute(async (req, res) => {
    const creatorId = validId(req.params.creatorId);
    const albumId = validId(req.params.albumId);

    if (!req.file) {
      fail("Select a cover image.");
    }

    const image = sharp(req.file.buffer, {
      limitInputPixels: 25000000,
    });

    let metadata;

    try {
      metadata = await image.metadata();
    } catch {
      fail("Invalid image.");
    }

    if (!["jpeg", "png", "webp"].includes(metadata.format)) {
      fail("Only JPG, PNG and WebP are supported.");
    }

    const cover = await image
      .rotate()
      .resize({
        width: 1200,
        height: 1200,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 80 })
      .toBuffer();

    if (cover.length > 1024 * 1024) {
      fail("Optimized cover exceeds 1 MB.");
    }

    const album = await Album.findOneAndUpdate(
      {
        _id: albumId,
        creatorId,
      },
      {
        $set: {
          coverImage: cover,
          coverUpdatedAt: new Date(),
        },
      },
      { new: true },
    );

    if (!album) {
      fail("Album not found.", 404);
    }

    res.json({ success: true });
  }),
);

// CUSTOMER: Album cover

router.get(
  "/albums/:albumId/cover",

  asyncRoute(async (req, res) => {
    const album = await Album.findById(validId(req.params.albumId)).select("+coverImage");

    if (!album?.coverImage?.length) {
      fail("Cover not found.", 404);
    }

    if (req.user?.role !== "ADMIN") {
      const creator = await CreatorProfile.exists({
        _id: album.creatorId,
        active: true,
      });

      if (!creator || album.status !== "PUBLISHED" || album.accessType === "PRIVATE") {
        fail("Cover not available.", 404);
      }
    }

    res.set("Cache-Control", "private, no-store");
    res.type("image/webp");
    res.send(album.coverImage);
  }),
);

// ADMIN: Attach newly uploaded media to album

router.post(
  "/admin/creators/:creatorId/albums/:albumId/media",
  requireRole("ADMIN"),

  asyncRoute(async (req, res) => {
    const creatorId = validId(req.params.creatorId);
    const albumId = validId(req.params.albumId);

    const { mediaType, mediaId } = req.body;

    validId(mediaId);

    if (!["IMAGE", "VIDEO"].includes(mediaType)) {
      fail("Invalid media type.");
    }

    await mongoose.connection.transaction(async (session) => {
      const album = await Album.findOne({
        _id: albumId,
        creatorId,
      }).session(session);

      if (!album) {
        fail("Album not found.", 404);
      }

      const creator = await CreatorProfile.exists({
        _id: creatorId,
        active: true,
      }).session(session);

      if (!creator) {
        fail("Model not available.", 404);
      }

      const purchased = await AlbumPurchase.exists({
        albumId,
        status: "PAID",
      }).session(session);

      if (purchased) {
        fail("Purchased album cannot be modified.", 409);
      }

      const Model = mediaType === "IMAGE" ? ImagePost : Video;

      const media = await Model.findOne({
        _id: mediaId,
        creatorId,
        albumId: null,
        visibility: "FREE",
      }).session(session);

      if (!media) {
        fail("Media not available for assignment.");
      }

      if (mediaType === "IMAGE") {
        if (media.status !== "DRAFT") {
          fail("Image post must be a draft.");
        }
      }

      if (mediaType === "VIDEO") {
        if (media.sourceType === "CLOUD_UPLOAD") {
          if (media.status !== "READY") {
            fail("Video upload or processing is not complete.");
          }

          const asset = await VideoAsset.findOne({
            videoId: media._id,
            kind: "source",
          }).session(session);

          if (!asset?.storageKey || !(asset.bytes > 0) || asset.bytes >= 80 * 1024 * 1024 || (album.accessType !== "FREE" && asset.playbackUrl)) {
            fail("Invalid or insecure cloud video.");
          }
        } else {
          if (media.status !== "DRAFT") {
            fail("Video must be a draft.");
          }

          if (album.accessType !== "FREE") {
            fail("Restricted albums require private cloud videos.");
          }
        }
      }

      await Album.updateOne({ _id: album._id }, { $inc: { __v: 1 } }, { session });

      media.albumId = album._id;
      media.status = "PUBLISHED";
      media.publishedAt = new Date();

      await media.save({ session });
    });

    res.json({ success: true });
  }),
);

export default router;
