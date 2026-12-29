import express from "express";
import multer from "multer";
import sharp from "sharp";
import { z } from "zod";

import { User } from "../models/index.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncRoute, HttpError } from "../lib/errors.js";

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
  },
});

function receiveAvatar(req, res, next) {
  upload.single("avatar")(req, res, (error) => {
    if (error) {
      return next(new HttpError(400, "INVALID_IMAGE", "Select one image, maximum 10 MB."));
    }

    next();
  });
}

router.patch(
  "/me/profile",
  requireAuth,
  receiveAvatar,

  asyncRoute(async (req, res) => {
    const data = z
      .object({
        name: z.string().trim().min(2).max(80),

        username: z
          .string()
          .trim()
          .toLowerCase()
          .regex(/^[a-z0-9_]{3,30}$/),
      })
      .parse(req.body);

    const updates = { ...data };

    if (req.file) {
      try {
        const image = sharp(req.file.buffer, {
          limitInputPixels: 25000000,
        });

        const metadata = await image.metadata();

        if (!["jpeg", "png", "webp"].includes(metadata.format)) {
          throw new Error("Unsupported image");
        }

        updates.avatarImage = await image
          .rotate()
          .resize({
            width: 512,
            height: 512,
            fit: "inside",
            withoutEnlargement: true,
          })
          .webp({ quality: 85 })
          .toBuffer();

        updates.avatarUrl = `/api/me/avatar?v=${Date.now()}`;
      } catch {
        throw new HttpError(400, "INVALID_IMAGE", "Select a valid JPG, PNG or WebP image.");
      }
    }

    let user;

    try {
      user = await User.findByIdAndUpdate(
        req.user._id,
        { $set: updates },
        {
          new: true,
          runValidators: true,
        },
      );
    } catch (error) {
      if (error.code === 11000) {
        throw new HttpError(409, "USERNAME_EXISTS", "This username is already taken.");
      }

      throw error;
    }

    if (!user) {
      throw new HttpError(404, "USER_NOT_FOUND", "User not found.");
    }

    res.json({
      id: String(user._id),
      name: user.name,
      username: user.username,
      avatarUrl: user.avatarUrl || "",
    });
  }),
);

// Serve the current user's profile image

router.get(
  "/me/avatar",
  requireAuth,

  asyncRoute(async (req, res) => {
    const user = await User.findById(req.user._id).select("+avatarImage");

    if (!user?.avatarImage?.length) {
      throw new HttpError(404, "IMAGE_NOT_FOUND", "Profile picture not found.");
    }

    res.set("Cache-Control", "private, no-store");

    res.type("image/webp");

    res.send(user.avatarImage);
  }),
);

export default router;
