import mongoose from "mongoose";
const { Schema, model, models } = mongoose;
const options = {
  timestamps: true,
  toJSON: {
    virtuals: true,
    transform(_doc, ret) {
      ret.id = String(ret._id);
      delete ret._id;
      delete ret.__v;
      return ret;
    },
  },
  toObject: { virtuals: true },
};
const ref = { type: Schema.Types.ObjectId };

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["VIEWER", "CREATOR", "ADMIN"], default: "VIEWER", index: true },
    avatarUrl: String,
    avatarImage: {
      type: Buffer,
      select: false,
    },
    emailVerifiedAt: Date,
  },
  options,
);

const creatorSchema = new Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
    },
    displayName: {
      type: String,
      required: true,
    },
    bio: {
      type: String,
      default: "",
    },
    category: String,
    avatarUrl: String,
    coverUrl: String,

    socials: {
      instagram: { type: String, default: "" },
      tiktok: { type: String, default: "" },
      twitter: { type: String, default: "" },
    },

    verified: {
      type: Boolean,
      default: false,
    },
    active: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  options,
);

creatorSchema.index({ active: 1, displayName: 1 });

const categorySchema = new Schema(
  { slug: { type: String, required: true, unique: true }, name: { type: String, required: true, unique: true }, description: { type: String, default: "" }, active: { type: Boolean, default: true } },
  options,
);
const videoSchema = new Schema(
  {
    albumId: {
      ...ref,
      ref: "Album",
      default: null,
      index: true,
    },
    creatorId: { ...ref, ref: "CreatorProfile", required: true, index: true },
    categoryId: { ...ref, ref: "Category", default: null, index: true },
    slug: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    description: { type: String, default: "" },
    thumbnailUrl: String,
    durationSeconds: Number,
    visibility: { type: String, enum: ["FREE", "PREMIUM", "UNLISTED", "PRIVATE"], default: "FREE" },
    status: { type: String, enum: ["PENDING", "UPLOADING", "PROCESSING", "READY", "FAILED", "DRAFT", "PUBLISHED"], default: "PENDING" },
    sourceType: { type: String, enum: ["CLOUD_UPLOAD", "STREAMTAPE", "EXTERNAL_URL"], default: "CLOUD_UPLOAD" },
    externalUrl: String,
    externalVideoId: String,
    embedUrl: String,
    publishedAt: Date,
    isDemo: { type: Boolean, default: false },
  },
  options,
);
videoSchema.index({ status: 1, publishedAt: -1 });
videoSchema.index({ creatorId: 1, status: 1 });
videoSchema.index({ sourceType: 1, status: 1 });

// ==========================================
// IMAGE POST SCHEMA
// ==========================================

const imageItemSchema = new Schema({
  storageKey: {
    type: String,
    required: true,
  },

  mimeType: {
    type: String,
    default: "image/webp",
  },

  originalName: {
    type: String,
    default: "",
  },

  bytes: {
    type: Number,
    required: true,
    min: 1,
    max: 10 * 1024 * 1024,
  },

  width: {
    type: Number,
    min: 1,
  },

  height: {
    type: Number,
    min: 1,
  },

  position: {
    type: Number,
    default: 0,
    min: 0,
  },
});

const imagePostSchema = new Schema(
  {
    albumId: {
      ...ref,
      ref: "Album",
      default: null,
      index: true,
    },
    creatorId: {
      ...ref,
      ref: "CreatorProfile",
      required: true,
    },

    categoryId: {
      ...ref,
      ref: "Category",
      required: true,
    },

    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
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

    images: {
      type: [imageItemSchema],
      required: true,
      validate: {
        validator: function (images) {
          return images.length >= 1 && images.length <= 20;
        },
        message: "Upload between 1 and 20 images.",
      },
    },

    visibility: {
      type: String,
      enum: ["FREE", "PREMIUM", "UNLISTED", "PRIVATE"],
      default: "FREE",
    },

    status: {
      type: String,
      enum: ["DRAFT", "PUBLISHED"],
      default: "DRAFT",
    },

    publishedAt: {
      type: Date,
      default: null,
    },

    createdBy: {
      ...ref,
      ref: "User",
      required: true,
    },
  },
  options,
);

// Optimized database indexes

imagePostSchema.index({
  creatorId: 1,
  status: 1,
  publishedAt: -1,
});

imagePostSchema.index({
  categoryId: 1,
  status: 1,
  publishedAt: -1,
});

imagePostSchema.index({
  status: 1,
  publishedAt: -1,
});

imagePostSchema.index({
  createdAt: -1,
});

const assetSchema = new Schema(
  {
    videoId: { ...ref, ref: "Video", required: true, index: true },
    kind: { type: String, required: true },
    storageKey: String,
    mimeType: String,
    bytes: Number,
    width: Number,
    height: Number,
    bitrate: Number,
    playbackUrl: String,
    metadata: Schema.Types.Mixed,
  },
  options,
);
assetSchema.index({ videoId: 1, kind: 1, storageKey: 1 }, { unique: true, sparse: true });
const sessionSchema = new Schema(
  {
    userId: { ...ref, ref: "User", required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    csrfHash: { type: String, required: true },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    lastSeenAt: { type: Date, default: Date.now },
    ipHash: String,
    userAgent: String,
  },
  options,
);
const resetSchema = new Schema(
  {
    userId: { ...ref, ref: "User", required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    usedAt: Date,
  },
  options,
);
const favoriteSchema = new Schema({ userId: { ...ref, ref: "User", required: true }, videoId: { ...ref, ref: "Video", required: true } }, options);
favoriteSchema.index({ userId: 1, videoId: 1 }, { unique: true });
favoriteSchema.index({ videoId: 1 });
const followSchema = new Schema({ userId: { ...ref, ref: "User", required: true }, creatorId: { ...ref, ref: "CreatorProfile", required: true } }, options);
followSchema.index({ userId: 1, creatorId: 1 }, { unique: true });
followSchema.index({ creatorId: 1 });
const historySchema = new Schema(
  {
    userId: { ...ref, ref: "User", required: true },
    videoId: { ...ref, ref: "Video", required: true },
    progressSeconds: { type: Number, default: 0, min: 0 },
    completed: { type: Boolean, default: false },
    lastWatchedAt: { type: Date, default: Date.now },
  },
  options,
);
historySchema.index({ userId: 1, videoId: 1 }, { unique: true });
historySchema.index({ userId: 1, lastWatchedAt: -1 });
const planSchema = new Schema(
  {
    creatorId: {
      ...ref,
      ref: "CreatorProfile",
      required: true,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    description: {
      type: String,
      default: "",
    },

    priceMinor: {
      type: Number,
      required: true,
      min: 1,
    },

    currency: {
      type: String,
      default: "INR",
    },

    interval: {
      type: String,
      default: "day",
    },

    durationDays: {
      type: Number,
      default: 30,
      min: 1,
      max: 365,
    },

    features: {
      type: [String],
      default: [],
    },

    accessImages: {
      type: Boolean,
      default: true,
    },

    accessVideos: {
      type: Boolean,
      default: true,
    },

    accessAlbums: {
      type: Boolean,
      default: true,
    },

    featured: {
      type: Boolean,
      default: false,
    },

    active: {
      type: Boolean,
      default: true,
    },
  },
  options,
);
planSchema.index({ creatorId: 1, active: 1 });
const subscriptionSchema = new Schema(
  {
    userId: { ...ref, ref: "User", required: true },
    creatorId: { ...ref, ref: "CreatorProfile", required: true },
    planId: { ...ref, ref: "SubscriptionPlan", required: true },
    planName: {
      type: String,
      default: "",
    },

    accessImages: {
      type: Boolean,
      default: true,
    },

    accessVideos: {
      type: Boolean,
      default: true,
    },

    accessAlbums: {
      type: Boolean,
      default: true,
    },
    status: { type: String, enum: ["PENDING", "ACTIVE", "PAST_DUE", "CANCELLED", "EXPIRED"], default: "PENDING" },
    provider: String,
    providerCustomerId: String,
    providerSubscriptionId: String,
    currentPeriodStart: Date,
    currentPeriodEnd: Date,
    cancelAtPeriodEnd: { type: Boolean, default: false },
  },
  options,
);
subscriptionSchema.index({ userId: 1, creatorId: 1 }, { unique: true });
subscriptionSchema.index({ status: 1, currentPeriodEnd: 1 });
const paymentSchema = new Schema(
  {
    userId: { ...ref, ref: "User", required: true },
    subscriptionId: { ...ref, ref: "Subscription", default: null },
    provider: { type: String, required: true },
    providerPaymentId: String,
    providerOrderId: String,
    amountMinor: { type: Number, required: true },
    currency: { type: String, required: true },
    status: { type: String, enum: ["CREATED", "PAID", "FAILED", "REFUNDED"], default: "CREATED" },
    idempotencyKey: { type: String, required: true, unique: true },
    raw: Schema.Types.Mixed,
  },
  options,
);
paymentSchema.index({ provider: 1, providerPaymentId: 1 });
const notificationSchema = new Schema(
  {
    userId: { ...ref, ref: "User", required: true, index: true },
    type: { type: String, required: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    data: Schema.Types.Mixed,
    readAt: Date,
  },
  options,
);
notificationSchema.index({ userId: 1, readAt: 1, createdAt: -1 });
const processingSchema = new Schema(
  {
    videoId: { ...ref, ref: "Video", required: true, index: true },
    provider: String,
    externalId: String,
    status: { type: String, enum: ["QUEUED", "RUNNING", "SUCCEEDED", "FAILED"], default: "QUEUED" },
    attempts: { type: Number, default: 0 },
    error: String,
  },
  options,
);
const auditSchema = new Schema(
  {
    actorId: { ...ref, ref: "User", default: null, index: true },
    action: { type: String, required: true },
    targetType: { type: String, required: true },
    targetId: String,
    ipHash: String,
    metadata: Schema.Types.Mixed,
  },
  options,
);
auditSchema.index({ createdAt: -1 });
const webhookSchema = new Schema({ provider: { type: String, required: true }, externalId: { type: String, required: true }, payload: Schema.Types.Mixed, processedAt: Date, error: String }, options);
webhookSchema.index({ provider: 1, externalId: 1 }, { unique: true });
const settingSchema = new Schema({ key: { type: String, required: true, unique: true }, value: Schema.Types.Mixed }, options);

export const User = models.User || model("User", userSchema);
export const CreatorProfile = models.CreatorProfile || model("CreatorProfile", creatorSchema);
export const Category = models.Category || model("Category", categorySchema);
export const Video = models.Video || model("Video", videoSchema);
export const ImagePost = models.ImagePost || model("ImagePost", imagePostSchema);
export const VideoAsset = models.VideoAsset || model("VideoAsset", assetSchema);
export const Session = models.Session || model("Session", sessionSchema);
export const PasswordResetToken = models.PasswordResetToken || model("PasswordResetToken", resetSchema);
export const Favorite = models.Favorite || model("Favorite", favoriteSchema);
export const Follow = models.Follow || model("Follow", followSchema);
export const WatchHistory = models.WatchHistory || model("WatchHistory", historySchema);
export const SubscriptionPlan = models.SubscriptionPlan || model("SubscriptionPlan", planSchema);
export const Subscription = models.Subscription || model("Subscription", subscriptionSchema);
export const Payment = models.Payment || model("Payment", paymentSchema);
export const Notification = models.Notification || model("Notification", notificationSchema);
export const VideoProcessingJob = models.VideoProcessingJob || model("VideoProcessingJob", processingSchema);
export const AuditLog = models.AuditLog || model("AuditLog", auditSchema);
export const WebhookEvent = models.WebhookEvent || model("WebhookEvent", webhookSchema);
export const PlatformSetting = models.PlatformSetting || model("PlatformSetting", settingSchema);
