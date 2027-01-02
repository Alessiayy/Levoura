import express from "express";
import mongoose from "mongoose";
import multer from "multer";
import sharp from "sharp";
import path from "node:path";
import fs from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { deleteCreatorCascade } from "../services/creatorDeletion.js";
import { CreatorProfile, Category } from "../models/index.js";

import { requireRole } from "../middleware/auth.js";
import { asyncRoute, HttpError } from "../lib/errors.js";

const router = express.Router();

const uploadDir = fileURLToPath(new URL("../../uploads/creators/", import.meta.url));

router.use(requireRole("ADMIN"));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 2,
    fields: 15,
    fieldSize: 4096,
  },
  fileFilter(req, file, cb) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      return cb(new HttpError(400, "INVALID_IMAGE", "Select a JPG, PNG or WebP image."));
    }
    cb(null, true);
  },
}).fields([
  { name: "avatarFile", maxCount: 1 },
  { name: "coverFile", maxCount: 1 },
]);

function receiveImages(req, res, next) {
  upload(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      return next(new HttpError(400, "UPLOAD_ERROR", error.message));
    }
    next(error);
  });
}

async function saveImage(file, width, height, fit = "cover") {
  if (!file) return undefined;

  let buffer;

  try {
    const image = sharp(file.buffer, {
      limitInputPixels: 16000000,
    });

    const metadata = await image.metadata();

    if (!["jpeg", "png", "webp"].includes(metadata.format)) {
      throw new Error("Unsupported image");
    }

    buffer = await image
      .rotate()
      .resize(width, height, {
        fit,
        withoutEnlargement: true,
      })
      .webp({ quality: 88 })
      .toBuffer();
  } catch {
    throw new HttpError(400, "INVALID_IMAGE", "Image is invalid or too large.");
  }

  await fs.mkdir(uploadDir, { recursive: true });

  const filename = `${randomUUID()}.webp`;

  await fs.writeFile(path.join(uploadDir, filename), buffer);

  return `/uploads/creators/${filename}`;
}

function socialUrl(value, hosts) {
  if (!value) return "";

  try {
    const url = new URL(value);

    if (url.protocol !== "https:" || !hosts.includes(url.hostname) || url.username || url.password || /[<>"']/.test(url.href) || url.href.length > 500) {
      throw new Error("Invalid URL");
    }

    return url.href;
  } catch {
    throw new HttpError(400, "INVALID_SOCIAL_URL", "Enter a valid HTTPS social profile URL.");
  }
}

async function saveCreator(req, res) {
  const body = req.body || {};
  const editing = Boolean(req.params.id);

  const displayName = String(body.name || "").trim();
  const slug = String(body.username || "")
    .trim()
    .replace(/^@/, "")
    .toLowerCase();

  const category = String(body.category || "").trim();
  const bio = String(body.bio || "").trim();

  if (displayName.length < 2 || displayName.length > 80 || /[<>"']/.test(displayName)) {
    throw new HttpError(400, "INVALID_NAME", "Enter a valid creator name.");
  }

  if (!/^[a-z0-9_-]{3,30}$/.test(slug)) {
    throw new HttpError(400, "INVALID_USERNAME", "Username must contain 3–30 letters, numbers, underscores or hyphens.");
  }

  if (bio.length > 1000 || /[<>]/.test(bio)) {
    throw new HttpError(400, "INVALID_BIO", "Enter a valid bio.");
  }

  const socials = {
    instagram: socialUrl(body.social_instagram, ["instagram.com", "www.instagram.com"]),
    tiktok: socialUrl(body.social_tiktok, ["tiktok.com", "www.tiktok.com"]),
    twitter: socialUrl(body.social_twitter, ["x.com", "www.x.com", "twitter.com", "www.twitter.com"]),
  };

  if (editing && !mongoose.isValidObjectId(req.params.id)) {
    throw new HttpError(400, "INVALID_ID", "Invalid creator ID.");
  }

  const existing = editing ? await CreatorProfile.findById(req.params.id) : null;

  if (editing && !existing) {
    throw new HttpError(404, "NOT_FOUND", "Creator not found.");
  }

  if (!(await Category.exists({ name: category, active: true })) && existing?.category !== category) {
    throw new HttpError(400, "INVALID_CATEGORY", "Select a valid category.");
  }

  const duplicate = await CreatorProfile.findOne({ slug });

  if (duplicate && String(duplicate._id) !== String(existing?._id)) {
    throw new HttpError(409, "USERNAME_EXISTS", "Username already exists.");
  }

  const avatarUrl = await saveImage(req.files?.avatarFile?.[0], 1200, 1200, "inside");

  const coverUrl = await saveImage(req.files?.coverFile?.[0], 1500, 500);

  const payload = {
    displayName,
    slug,
    category,
    bio,
    socials,
    active: body.active === "true",
    verified: body.verified === "true",
    ...(avatarUrl ? { avatarUrl } : {}),
    ...(coverUrl ? { coverUrl } : {}),
  };

  let creator;

  try {
    if (editing) {
      creator = await CreatorProfile.findByIdAndUpdate(existing._id, { $set: payload }, { new: true, runValidators: true });

      if (!creator) {
        throw new HttpError(404, "NOT_FOUND", "Creator not found.");
      }
    } else {
      creator = await CreatorProfile.create(payload);
    }
  } catch (error) {
    if (error.code === 11000) {
      console.error("Creator duplicate key:", {
        keyPattern: error.keyPattern,
        keyValue: error.keyValue,
      });

      throw new HttpError(409, "CREATOR_EXISTS", "Duplicate creator field: " + Object.keys(error.keyPattern || {}).join(", "));
    }

    throw error;
  }

  res.status(editing ? 200 : 201).json({
    message: "Creator saved successfully.",
    creator,
  });
}

router.get(
  "/",
  asyncRoute(async (req, res) => {
    const creators = await CreatorProfile.find().sort({ createdAt: -1 }).lean();

    res.json(
      creators.map((c) => ({
        id: String(c._id),
        name: c.displayName,
        username: `@${c.slug}`,
        category: c.category,
        bio: c.bio,
        avatar: c.avatarUrl || "",
        cover: c.coverUrl || "",
        active: c.active !== false,
        verified: c.verified,
        socials: c.socials || {},
      })),
    );
  }),
);

router.post("/", receiveImages, asyncRoute(saveCreator));
router.patch("/:id", receiveImages, asyncRoute(saveCreator));

router.delete(
  "/:id",

  asyncRoute(async (req, res) => {
    if (req.body?.confirmation !== "DELETE") {
      throw new HttpError(400, "CONFIRMATION_REQUIRED", "Type DELETE to permanently delete this creator.");
    }

    const result = await deleteCreatorCascade(req.params.id, req.user._id);

    res.json(result);
  }),
);

export default router;
