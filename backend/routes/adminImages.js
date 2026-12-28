import express from "express";
import mongoose from "mongoose";
import multer from "multer";
import sharp from "sharp";
import path from "node:path";
import fs from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { albumAccessInfo, requireAlbumAccess } from "../services/albumAccess.js";

import { ImagePost, CreatorProfile, Category, Subscription } from "../models/index.js";

import { requireRole } from "../middleware/auth.js";
import { asyncRoute, HttpError } from "../lib/errors.js";

const router = express.Router();

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const MAX_IMAGES = 20;

const ROOT = fileURLToPath(new URL("../../uploads/private-images/", import.meta.url));

const TEMP = path.join(ROOT, "temp");

await fs.mkdir(ROOT, { recursive: true });
await fs.mkdir(TEMP, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: TEMP,
    filename: (_req, _file, callback) => {
      callback(null, randomUUID());
    },
  }),

  limits: {
    fileSize: MAX_IMAGE_SIZE,
    files: MAX_IMAGES,
    fields: 10,
    fieldSize: 10000,
    parts: 30,
  },

  fileFilter: (_req, file, callback) => {
    const allowed = ["image/jpeg", "image/png", "image/webp"];

    if (!allowed.includes(file.mimetype)) {
      return callback(new HttpError(400, "INVALID_IMAGE", "Only JPG, PNG and WebP images are allowed."));
    }

    callback(null, true);
  },
});

function receiveImages(req, res, next) {
  upload.array("images", MAX_IMAGES)(req, res, (error) => {
    if (!error) return next();

    if (error instanceof multer.MulterError) {
      return next(new HttpError(400, error.code, "Upload up to 20 images, maximum 10 MB each."));
    }

    next(error);
  });
}

function validId(value) {
  if (!mongoose.isObjectIdOrHexString(value)) {
    throw new HttpError(400, "INVALID_ID", "Invalid database ID.");
  }

  return value;
}

const postInput = z.object({
  title: z.string().trim().min(2).max(150),
  description: z.string().max(2000).default(""),
  creatorId: z.string(),
  categoryId: z.string(),

  visibility: z.enum(["FREE", "PREMIUM", "PRIVATE", "UNLISTED"]).default("FREE"),

  status: z.enum(["DRAFT", "PUBLISHED"]).default("DRAFT"),
});

async function validatePost(body) {
  const data = postInput.parse(body);

  validId(data.creatorId);
  validId(data.categoryId);

  const [creator, category] = await Promise.all([
    CreatorProfile.exists({
      _id: data.creatorId,
      active: true,
    }),

    Category.exists({
      _id: data.categoryId,
      active: true,
    }),
  ]);

  if (!creator) {
    throw new HttpError(400, "INVALID_CREATOR", "Select an active model.");
  }

  if (!category) {
    throw new HttpError(400, "INVALID_CATEGORY", "Select an active category.");
  }

  return data;
}

async function removeFiles(files) {
  await Promise.allSettled(files.map((file) => fs.unlink(file)));
}

async function optimizeImage(file, position, createdFiles) {
  const input = sharp(file.path, {
    limitInputPixels: 25000000,
  });

  let metadata;

  try {
    metadata = await input.metadata();
  } catch {
    throw new HttpError(400, "INVALID_IMAGE", "The selected image is invalid.");
  }

  if (!["jpeg", "png", "webp"].includes(metadata.format)) {
    throw new HttpError(400, "INVALID_IMAGE", "Unsupported image format.");
  }

  const storageKey = `${randomUUID()}.webp`;
  const destination = path.join(ROOT, storageKey);

  createdFiles.push(destination);

  const result = await input
    .rotate()
    .resize({
      width: 2000,
      height: 2000,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 82 })
    .toFile(destination);

  if (result.size > MAX_IMAGE_SIZE) {
    throw new HttpError(400, "IMAGE_TOO_LARGE", "Optimized image exceeds the size limit.");
  }

  return {
    storageKey,
    mimeType: "image/webp",
    originalName: file.originalname.slice(0, 255),
    bytes: result.size,
    width: result.width,
    height: result.height,
    position,
  };
}

function serializePost(post) {
  return {
    id: String(post._id),
    albumId: post.albumId ? String(post.albumId) : null,
    title: post.title,
    description: post.description,
    creatorId: String(post.creatorId),
    categoryId: String(post.categoryId),
    visibility: post.visibility,
    status: post.status,
    publishedAt: post.publishedAt,
    createdAt: post.createdAt,

    images: post.images.map((image) => ({
      id: String(image._id),
      width: image.width,
      height: image.height,
      position: image.position,

      url: `/api/images/${post._id}/media/${image._id}`,
    })),
  };
}

// ADMIN: List all image posts

router.get(
  "/admin/images",
  requireRole("ADMIN"),
  asyncRoute(async (req, res) => {
    const posts = await ImagePost.find().sort({ createdAt: -1 }).lean();

    res.json(
      await Promise.all(
        posts.map(async (post) => ({
          ...serializePost(post),
          ...(await albumAccessInfo(req.user, post)),
          locked: false,
        })),
      ),
    );
  }),
);

// ADMIN: Create an image gallery

router.post(
  "/admin/images",
  requireRole("ADMIN"),
  receiveImages,

  asyncRoute(async (req, res) => {
    const files = req.files || [];
    const createdFiles = [];

    let post;

    try {
      const data = await validatePost(req.body);

      if (!files.length) {
        throw new HttpError(400, "IMAGES_REQUIRED", "Select at least one image.");
      }

      const images = [];

      for (let i = 0; i < files.length; i++) {
        images.push(await optimizeImage(files[i], i, createdFiles));
      }

      post = await ImagePost.create({
        ...data,
        slug: randomUUID(),
        images,
        createdBy: req.user._id,

        publishedAt: data.status === "PUBLISHED" ? new Date() : null,
      });
    } catch (error) {
      await removeFiles(createdFiles);
      throw error;
    } finally {
      await removeFiles(files.map((file) => file.path));
    }

    res.status(201).json(serializePost(post));
  }),
);

// ADMIN: Edit post and reassign model

router.patch(
  "/admin/images/:id",
  requireRole("ADMIN"),

  asyncRoute(async (req, res) => {
    const post = await ImagePost.findById(validId(req.params.id));

    if (!post) {
      throw new HttpError(404, "NOT_FOUND", "Image post not found.");
    }

    if (post.albumId) {
      throw new HttpError(409, "ALBUM_ASSIGNMENT", "Remove this image post from its album before editing.");
    }

    const data = await validatePost({
      title: post.title,
      description: post.description,
      creatorId: String(post.creatorId),
      categoryId: String(post.categoryId),
      visibility: post.visibility,
      status: post.status,
      ...req.body,
    });

    Object.assign(post, data);

    if (post.status === "PUBLISHED") {
      post.publishedAt ||= new Date();
    } else {
      post.publishedAt = null;
    }

    await post.save();

    res.json(serializePost(post));
  }),
);

// ADMIN: Delete complete image gallery

router.delete(
  "/admin/images/:id",
  requireRole("ADMIN"),

  asyncRoute(async (req, res) => {
    const post = await ImagePost.findById(validId(req.params.id));

    if (post?.albumId) {
      throw new HttpError(409, "ALBUM_ASSIGNMENT", "Remove this image post from its album before deleting.");
    }

    if (post) {
      const deleted = await ImagePost.deleteOne({
        _id: post._id,
        albumId: null,
      });

      if (!deleted.deletedCount) {
        throw new HttpError(409, "ALBUM_ASSIGNMENT", "Image post assignment has changed.");
      }
    }
    if (!post) {
      throw new HttpError(404, "NOT_FOUND", "Image post not found.");
    }

    await removeFiles(post.images.map((image) => path.join(ROOT, path.basename(image.storageKey))));

    res.json({ success: true });
  }),
);

// CUSTOMER: Published galleries for a model

router.get(
  "/creators/:creatorId/images",

  asyncRoute(async (req, res) => {
    const creatorId = validId(req.params.creatorId);

    const creator = await CreatorProfile.exists({
      _id: creatorId,
      active: true,
    });

    if (!creator) {
      throw new HttpError(404, "NOT_FOUND", "Model not found.");
    }

    const posts = await ImagePost.find({
      creatorId,

      ...(req.user?.role === "ADMIN"
        ? {}
        : {
            status: "PUBLISHED",
            visibility: { $in: ["FREE", "PREMIUM"] },
          }),
    })
      .sort({ publishedAt: -1 })
      .lean();

    const subscribed = req.user
      ? await Subscription.exists({
          userId: req.user._id,
          creatorId,
          status: "ACTIVE",
          currentPeriodEnd: { $gt: new Date() },
        })
      : false;

    res.set("Cache-Control", "private, no-store");

    res.json(
      await Promise.all(
        posts.map(async (post) => {
          const access = await albumAccessInfo(req.user, post);

          const item = {
            ...serializePost(post),
            ...access,
          };

          item.locked = post.albumId ? access.albumLocked : post.visibility === "PREMIUM" && !subscribed && req.user?.role !== "ADMIN";

          if (item.locked) {
            item.imageCount = item.images.length;
            item.images = [];
          }

          return item;
        }),
      ),
    );
  }),
);

// SECURE IMAGE DELIVERY

router.get(
  "/images/:postId/media/:imageId",

  asyncRoute(async (req, res) => {
    const post = await ImagePost.findById(validId(req.params.postId));

    if (!post) {
      throw new HttpError(404, "NOT_FOUND", "Image not found.");
    }

    const isAdmin = req.user?.role === "ADMIN";

    if (!isAdmin) {
      const creator = await CreatorProfile.exists({
        _id: post.creatorId,
        active: true,
      });

      if (!creator || post.status !== "PUBLISHED" || post.visibility === "PRIVATE") {
        throw new HttpError(404, "NOT_FOUND", "Image not available.");
      }

      if (post.albumId) {
        await requireAlbumAccess(req.user, post);
      } else if (post.visibility === "PREMIUM") {
        const subscription = req.user
          ? await Subscription.exists({
              userId: req.user._id,
              creatorId: post.creatorId,
              status: "ACTIVE",
              currentPeriodEnd: { $gt: new Date() },
            })
          : null;

        if (!subscription) {
          throw new HttpError(403, "SUBSCRIPTION_REQUIRED", "Subscribe to unlock this image.");
        }
      }
    }

    const image = post.images.id(validId(req.params.imageId));

    if (!image) {
      throw new HttpError(404, "NOT_FOUND", "Image not found.");
    }

    res.set("Cache-Control", "private, no-store");
    res.set("X-Content-Type-Options", "nosniff");
    res.type("image/webp");

    res.sendFile(path.join(ROOT, path.basename(image.storageKey)));
  }),
);

export default router;
