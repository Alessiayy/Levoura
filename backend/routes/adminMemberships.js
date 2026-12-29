import express from "express";
import mongoose from "mongoose";
import { z } from "zod";

import { CreatorProfile, SubscriptionPlan } from "../models/index.js";

import { requireRole } from "../middleware/auth.js";

import { asyncRoute, HttpError } from "../lib/errors.js";

const router = express.Router();

const planInput = z.object({
  id: z.string().optional(),

  name: z.string().trim().min(2).max(100),

  description: z.string().max(1000).default(""),

  priceMinor: z.number().int().min(1).max(100000000),

  durationDays: z.number().int().min(1).max(365),

  features: z.array(z.string().trim().min(1).max(150)).max(20).default([]),

  accessImages: z.boolean().default(true),

  accessVideos: z.boolean().default(true),

  accessAlbums: z.boolean().default(true),

  featured: z.boolean().default(false),

  active: z.boolean().default(true),
});

function validId(value) {
  if (!mongoose.isObjectIdOrHexString(value)) {
    throw new HttpError(400, "INVALID_ID", "Invalid database ID.");
  }

  return value;
}

function serializePlan(plan) {
  return {
    id: String(plan._id),
    name: plan.name,
    description: plan.description || "",
    priceMinor: plan.priceMinor,
    currency: plan.currency,
    durationDays: plan.durationDays || 30,
    features: plan.features || [],
    accessImages: plan.accessImages !== false,
    accessVideos: plan.accessVideos !== false,
    accessAlbums: plan.accessAlbums !== false,
    featured: Boolean(plan.featured),
    active: plan.active !== false,
  };
}

// List all creator plans for admin

router.get(
  "/admin/creators/:creatorId/plans",
  requireRole("ADMIN"),

  asyncRoute(async (req, res) => {
    const creatorId = validId(req.params.creatorId);

    const plans = await SubscriptionPlan.find({
      creatorId,
    }).sort({ createdAt: 1 });

    res.json(plans.map(serializePlan));
  }),
);

// Create or update plans

router.put(
  "/admin/creators/:creatorId/plans",
  requireRole("ADMIN"),

  asyncRoute(async (req, res) => {
    const creatorId = validId(req.params.creatorId);

    const plans = z.array(planInput).max(20).parse(req.body.plans);

    const creator = await CreatorProfile.exists({
      _id: creatorId,
    });

    if (!creator) {
      throw new HttpError(404, "CREATOR_NOT_FOUND", "Model not found.");
    }

    const ids = plans.filter((p) => p.id).map((p) => p.id);

    if (new Set(ids).size !== ids.length) {
      throw new HttpError(400, "DUPLICATE_PLAN", "Duplicate membership plan.");
    }

    await mongoose.connection.transaction(async (session) => {
      for (const item of plans) {
        const { id, ...data } = item;

        const update = {
          ...data,
          currency: "INR",
          interval: "day",
        };

        if (id) {
          const existing = await SubscriptionPlan.findOne({
            _id: validId(id),
            creatorId,
          }).session(session);

          if (!existing) {
            throw new HttpError(404, "PLAN_NOT_FOUND", "Membership plan not found.");
          }

          if (existing.currency !== "INR") {
            throw new HttpError(409, "CURRENCY_MISMATCH", "Create a new INR plan instead of converting this plan.");
          }

          Object.assign(existing, update);

          await existing.save({ session });
        } else {
          await SubscriptionPlan.create(
            [
              {
                creatorId,
                ...update,
              },
            ],
            { session },
          );
        }
      }
    });

    res.json({
      success: true,
      message: "Membership plans saved.",
    });
  }),
);

export default router;
