import mongoose from "mongoose";

const { Schema, model, models } = mongoose;

const albumSchema = new Schema(
  {
    creatorId: {
      type: Schema.Types.ObjectId,
      ref: "CreatorProfile",
      required: true,
      index: true,
    },

    coverImage: {
      type: Buffer,
      select: false,
      default: undefined,
    },

    coverUpdatedAt: {
      type: Date,
      default: null,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    description: {
      type: String,
      default: "",
      maxlength: 2000,
    },

    accessType: {
      type: String,
      enum: ["FREE", "PREMIUM", "PAID", "PRIVATE"],
      default: "FREE",
    },

    priceMinor: {
      type: Number,
      default: 0,
      min: 0,
      max: 100000000,
      validate: Number.isInteger,
    },

    currency: {
      type: String,
      default: "INR",
      enum: ["INR"],
    },

    status: {
      type: String,
      enum: ["DRAFT", "PUBLISHED"],
      default: "DRAFT",
    },

    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true },
);

albumSchema.index({
  creatorId: 1,
  status: 1,
  createdAt: -1,
});

const albumPurchaseSchema = new Schema(
  {
    albumId: {
      type: Schema.Types.ObjectId,
      ref: "Album",
      required: true,
    },

    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    amountMinor: {
      type: Number,
      required: true,
      min: 1,
    },

    currency: {
      type: String,
      default: "INR",
    },

    status: {
      type: String,
      enum: ["PENDING", "PAID", "REFUNDED"],
      default: "PENDING",
    },

    paymentReference: String,
  },
  { timestamps: true },
);

albumPurchaseSchema.index({ albumId: 1, userId: 1 }, { unique: true });

export const Album = models.Album || model("Album", albumSchema);

export const AlbumPurchase = models.AlbumPurchase || model("AlbumPurchase", albumPurchaseSchema);
