import mongoose from "mongoose";

const schema = new mongoose.Schema(
  {
    provider: {
      type: String,
      enum: ["LOCAL_CREATOR", "LOCAL_IMAGE", "S3"],
      required: true,
    },

    storageKey: {
      type: String,
      required: true,
    },

    attempts: {
      type: Number,
      default: 0,
    },

    nextAttemptAt: {
      type: Date,
      default: Date.now,
      index: true,
    },

    lastError: {
      type: String,
      default: "",
    },
  },
  { timestamps: true },
);

export const MediaCleanup = mongoose.models.MediaCleanup || mongoose.model("MediaCleanup", schema);
