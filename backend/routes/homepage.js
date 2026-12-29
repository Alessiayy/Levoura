import express from "express";
import multer from "multer";
import sharp from "sharp";
import { z } from "zod";

import { Homepage } from "../models/homepage.js";
import { CreatorProfile } from "../models/index.js";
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

const input = z.object({
  creatorId: z.string().regex(/^[a-f0-9]{24}$/i),

  title: z.string().trim().min(2).max(120),

  description: z.string().trim().max(500),
});

function fail(message, status = 400) {
  throw new HttpError(status, "HOMEPAGE_ERROR", message);
}

function serialize(hero) {
  if (!hero) return null;

  return {
    creatorId: String(hero.creatorId),

    title: hero.title,

    description: hero.description,

    imageUrl: hero.imageUpdatedAt ? `/api/homepage/hero/image?v=${new Date(hero.imageUpdatedAt).getTime()}` : "",
  };
}

function receiveImage(req, res, next) {
  upload.single("image")(req, res, (error) => {
    if (error) {
      return next(new HttpError(400, "INVALID_IMAGE", "Select one image, maximum 10 MB."));
    }

    next();
  });
}

// Read homepage settings

router.get(
  "/homepage/hero",
  asyncRoute(async (req, res) => {
    const hero = await Homepage.findById("home");

    res.set("Cache-Control", "private, no-store");

    if (!hero) return res.json(null);

    if (req.user?.role !== "ADMIN") {
      const active = await CreatorProfile.exists({
        _id: hero.creatorId,
        active: true,
      });

      if (!active) return res.json(null);
    }

    res.json(serialize(hero));
  }),
);

// Save homepage settings — admin only

router.put(
  "/admin/homepage/hero",
  requireRole("ADMIN"),
  receiveImage,

  asyncRoute(async (req, res) => {
    const data = input.parse(req.body);

    const creator = await CreatorProfile.exists({
      _id: data.creatorId,
      active: true,
    });

    if (!creator) {
      fail("Select an active model.");
    }

    const updates = {
      ...data,
    };

    if (req.file) {
      try {
        const image = sharp(req.file.buffer, {
          limitInputPixels: 25000000,
        });

        const metadata = await image.metadata();

        if (!["jpeg", "png", "webp"].includes(metadata.format)) {
          fail("Only JPG, PNG and WebP are supported.");
        }

        updates.image = await image
          .rotate()
          .resize({
            width: 1920,
            height: 1080,
            fit: "inside",
            withoutEnlargement: true,
          })
          .webp({ quality: 82 })
          .toBuffer();

        updates.imageUpdatedAt = new Date();
      } catch (error) {
        if (error instanceof HttpError) throw error;

        fail("Invalid or unsupported banner image.");
      }

      if (updates.image.length > 2 * 1024 * 1024) {
        fail("Optimized banner exceeds 2 MB.");
      }
    } else {
      const existing = await Homepage.exists({
        _id: "home",
        imageUpdatedAt: { $exists: true },
      });

      if (!existing) {
        fail("Upload a hero banner first.");
      }
    }

    const hero = await Homepage.findOneAndUpdate(
      { _id: "home" },
      { $set: updates },
      {
        new: true,
        upsert: true,
        runValidators: true,
      },
    );

    res.json(serialize(hero));
  }),
);

// Serve the uploaded banner

router.get(
  "/homepage/hero/image",

  asyncRoute(async (req, res) => {
    const hero = await Homepage.findById("home").select("+image");

    if (!hero?.image?.length) {
      fail("Banner not found.", 404);
    }

    if (req.user?.role !== "ADMIN") {
      const active = await CreatorProfile.exists({
        _id: hero.creatorId,
        active: true,
      });

      if (!active) {
        fail("Banner not available.", 404);
      }
    }

    res.set("Cache-Control", "private, no-store");

    res.type("image/webp");

    res.send(hero.image);
  }),
);

export default router;
