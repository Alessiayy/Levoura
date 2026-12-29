import express from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { asyncRoute, HttpError } from "../lib/errors.js";
import { hashPassword, opaqueToken, sha256, slugify, verifyPassword } from "../lib/security.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { rateLimit } from "../middleware/rateLimit.js";
import { createStorageAdapter } from "../services/storage/index.js";
import { createPaymentAdapter } from "../services/payments/index.js";
import { parseExternalVideoUrl, parseStreamtapeUrl } from "../services/videoSources.js";
import adminImagesRouter from "./adminImages.js";
import adminAlbumsRouter from "./adminAlbums.js";
import { albumAccessInfo, requireAlbumAccess } from "../services/albumAccess.js";
import albumExtrasRouter from "./albumExtras.js";
import adminCreatorsRouter from "./adminCreators.js";
import {
  AuditLog,
  Category,
  CreatorProfile,
  Favorite,
  Follow,
  Notification,
  PasswordResetToken,
  Payment,
  Session,
  Subscription,
  SubscriptionPlan,
  User,
  Video,
  VideoAsset,
  VideoProcessingJob,
  WatchHistory,
  WebhookEvent,
} from "../models/index.js";

const router = express.Router(),
  storage = createStorageAdapter(),
  payments = createPaymentAdapter();
const credentials = z.object({
  email: z
    .string()
    .email()
    .transform((v) => v.toLowerCase()),
  password: z.string().min(10).max(128),
});
const id = (value) => {
  if (!mongoose.isValidObjectId(value)) throw new HttpError(400, "INVALID_ID", "Invalid resource identifier.");
  return value;
};
const publicUser = (u) => u && { id: String(u._id || u.id), email: u.email, username: u.username, name: u.name, role: u.role, avatarUrl: u.avatarUrl, creator: u.creator && publicCreator(u.creator) };
const publicCreator = (c) =>
  c && {
    id: String(c._id || c.id),
    slug: c.slug,
    displayName: c.displayName,
    bio: c.bio,
    category: c.category,
    avatarUrl: c.avatarUrl,
    coverUrl: c.coverUrl,
    verified: c.verified,
    active: c.active !== false,
    socials: c.socials || {},
    _count: c._count || { followers: 0, subscriptions: 0, videos: 0 },
    plans: c.plans || [],
  };
const publicVideo = (v) => ({
  albumId: v.albumId ? String(v.albumId) : null,
  id: String(v._id || v.id),
  creatorId: String(v.creatorId?._id || v.creatorId?.id || v.creatorId),
  categoryId: v.categoryId ? String(v.categoryId._id || v.categoryId) : null,
  slug: v.slug,
  title: v.title,
  description: v.description,
  thumbnailUrl: v.thumbnailUrl,
  durationSeconds: v.durationSeconds,
  visibility: v.visibility,
  status: v.status,
  publishedAt: v.publishedAt,
  isDemo: v.isDemo,
  sourceType: v.sourceType,
  createdAt: v.createdAt,
  updatedAt: v.updatedAt,
  creator: v.creatorId?.displayName ? publicCreator(v.creatorId) : undefined,
  category: v.categoryId?.name ? { id: String(v.categoryId._id), name: v.categoryId.name, slug: v.categoryId.slug, description: v.categoryId.description } : undefined,
  _count: v._count || { history: 0, favorites: 0 },
});
function setSessionCookie(res, token, expires) {
  res.cookie("levoura_session", token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", expires });
}
async function createSession(req, res, user) {
  const token = opaqueToken(),
    csrf = opaqueToken(),
    expires = new Date(Date.now() + (Number(process.env.SESSION_TTL_DAYS) || 30) * 86400000);
  await Session.create({ userId: user._id, tokenHash: sha256(token), csrfHash: sha256(csrf), expiresAt: expires, userAgent: req.get("user-agent")?.slice(0, 300), ipHash: sha256(req.ip) });
  setSessionCookie(res, token, expires);
  return csrf;
}
const audit = (req, action, targetType, targetId, metadata) => AuditLog.create({ actorId: req.user?._id, action, targetType, targetId: String(targetId || ""), metadata, ipHash: sha256(req.ip) });
async function enrichCreators(items) {
  const ids = items.map((x) => x._id);
  const [follows, subs, videos, plans] = await Promise.all([
    Follow.aggregate([{ $match: { creatorId: { $in: ids } } }, { $group: { _id: "$creatorId", n: { $sum: 1 } } }]),
    Subscription.aggregate([{ $match: { creatorId: { $in: ids }, status: "ACTIVE" } }, { $group: { _id: "$creatorId", n: { $sum: 1 } } }]),
    Video.aggregate([{ $match: { creatorId: { $in: ids }, status: "PUBLISHED" } }, { $group: { _id: "$creatorId", n: { $sum: 1 } } }]),
    SubscriptionPlan.find({ creatorId: { $in: ids }, active: true }).lean(),
  ]);
  const map = (list) => new Map(list.map((x) => [String(x._id), x.n]));
  const fm = map(follows),
    sm = map(subs),
    vm = map(videos);
  return items.map((c) =>
    publicCreator({
      ...c,
      _count: { followers: fm.get(String(c._id)) || 0, subscriptions: sm.get(String(c._id)) || 0, videos: vm.get(String(c._id)) || 0 },
      plans: plans
        .filter((p) => String(p.creatorId) === String(c._id))
        .map((p) => ({ id: String(p._id), name: p.name, description: p.description, priceMinor: p.priceMinor, currency: p.currency, interval: p.interval })),
    }),
  );
}
async function enrichVideos(items, creators, user) {
  const ids = items.map((x) => x._id);
  const [history, favorites] = await Promise.all([
    WatchHistory.aggregate([{ $match: { videoId: { $in: ids } } }, { $group: { _id: "$videoId", n: { $sum: 1 } } }]),
    Favorite.aggregate([{ $match: { videoId: { $in: ids } } }, { $group: { _id: "$videoId", n: { $sum: 1 } } }]),
  ]);
  const hm = new Map(history.map((x) => [String(x._id), x.n])),
    fm = new Map(favorites.map((x) => [String(x._id), x.n])),
    cm = new Map(creators.map((x) => [x.id, x]));
  return Promise.all(
    items.map(async (v) => ({
      ...publicVideo({
        ...v,

        creatorId: {
          ...(v.creatorId || {}),
          ...cm.get(String(v.creatorId?._id || v.creatorId)),
        },

        _count: {
          history: hm.get(String(v._id)) || 0,
          favorites: fm.get(String(v._id)) || 0,
        },
      }),

      ...(await albumAccessInfo(user, v)),
    })),
  );
}

router.get(
  "/health",
  asyncRoute(async (_req, res) => {
    await mongoose.connection.db.command({ ping: 1 });
    res.json({ status: "ok", database: "mongodb", storageConfigured: storage.constructor.name !== "UnconfiguredStorageAdapter", paymentsConfigured: payments.configured });
  }),
);
router.post(
  "/auth/register",
  rateLimit({ max: 8, windowMs: 900000 }),
  asyncRoute(async (req, res) => {
    const data = credentials.extend({ name: z.string().min(2).max(80), username: z.string().regex(/^[a-z0-9_]{3,30}$/) }).parse(req.body);
    if (await User.exists({ $or: [{ email: data.email }, { username: data.username }] })) throw new HttpError(409, "ACCOUNT_EXISTS", "Email or username is already registered.");
    const { password, ...profile } = data,
      user = await User.create({ ...profile, passwordHash: await hashPassword(password) }),
      csrf = await createSession(req, res, user);
    res.status(201).json({ user: publicUser(user), csrfToken: csrf });
  }),
);
router.post(
  "/auth/login",
  rateLimit({ max: 8, windowMs: 900000 }),
  asyncRoute(async (req, res) => {
    const data = credentials.parse(req.body),
      user = await User.findOne({ email: data.email }).select("+passwordHash");
    if (!user || !(await verifyPassword(data.password, user.passwordHash))) throw new HttpError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
    const creator = await CreatorProfile.findOne({ userId: user._id }).lean(),
      csrf = await createSession(req, res, user);
    res.json({ user: publicUser({ ...user.toObject(), creator }), csrfToken: csrf });
  }),
);
router.get(
  "/auth/me",
  asyncRoute(async (req, res) => res.json({ user: publicUser(req.user), csrfToken: null })),
);
router.get(
  "/auth/csrf",
  requireAuth,
  asyncRoute(async (req, res) => {
    const csrf = opaqueToken();
    await Session.updateOne({ _id: req.session._id || req.session.id }, { $set: { csrfHash: sha256(csrf), lastSeenAt: new Date() } });
    res.json({ csrfToken: csrf });
  }),
);
router.post(
  "/auth/logout",
  requireAuth,
  asyncRoute(async (req, res) => {
    await Session.deleteOne({ _id: req.session._id || req.session.id });
    res.clearCookie("levoura_session", { path: "/" });
    res.status(204).end();
  }),
);
router.post(
  "/auth/password-reset/request",
  rateLimit({ max: 5, windowMs: 3600000 }),
  asyncRoute(async (req, res) => {
    const email = z.string().email().parse(req.body.email).toLowerCase(),
      user = await User.findOne({ email });
    if (user) {
      const token = opaqueToken();
      await PasswordResetToken.create({ userId: user._id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + (Number(process.env.PASSWORD_RESET_TTL_MINUTES) || 30) * 60000) });
      if (process.env.NODE_ENV === "development") res.set("x-development-reset-token", token);
    }
    res.json({ message: "If the account exists, reset instructions will be sent." });
  }),
);
router.post(
  "/auth/password-reset/confirm",
  rateLimit({ max: 8, windowMs: 3600000 }),
  asyncRoute(async (req, res) => {
    const data = z.object({ token: z.string().min(20), password: z.string().min(10).max(128) }).parse(req.body),
      record = await PasswordResetToken.findOne({ tokenHash: sha256(data.token), usedAt: null, expiresAt: { $gt: new Date() } });
    if (!record) throw new HttpError(400, "RESET_INVALID", "Reset link is invalid or expired.");
    await User.updateOne({ _id: record.userId }, { $set: { passwordHash: await hashPassword(data.password) } });
    await PasswordResetToken.updateOne({ _id: record._id }, { $set: { usedAt: new Date() } });
    await Session.deleteMany({ userId: record.userId });
    res.status(204).end();
  }),
);

router.get(
  "/bootstrap",
  asyncRoute(async (req, res) => {
    const creatorDocs = await CreatorProfile.find({ active: true }).sort({ displayName: 1 }).lean(),
      creators = await enrichCreators(creatorDocs),
      videoDocs = await Video.find({ status: "PUBLISHED" }).sort({ publishedAt: -1 }).limit(50).populate("categoryId").lean(),
      videos = await enrichVideos(videoDocs, creators, req.user);
    const categories = await Category.find({ active: true }).sort({ name: 1 }).lean();
    let viewer = { favorites: [], following: [], history: [], subscriptions: [], notifications: [] };
    if (req.user) {
      const [fav, fol, hist, subs, notes] = await Promise.all([
        Favorite.find({ userId: req.user._id }).lean(),
        Follow.find({ userId: req.user._id }).lean(),
        WatchHistory.find({ userId: req.user._id }).sort({ lastWatchedAt: -1 }).limit(30).lean(),
        Subscription.find({ userId: req.user._id }).populate("planId").lean(),
        Notification.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(30).lean(),
      ]);
      viewer = {
        favorites: fav.map((x) => String(x.videoId)),
        following: fol.map((x) => String(x.creatorId)),
        history: hist.map((x) => ({ ...x, id: String(x._id), videoId: String(x.videoId) })),
        subscriptions: subs.map((x) => ({ ...x, id: String(x._id), creatorId: String(x.creatorId), plan: x.planId })),
        notifications: notes.map((x) => ({ ...x, id: String(x._id) })),
      };
    }
    res.json({
      user: publicUser(req.user),
      creators,
      videos,
      categories: categories.map((x) => ({ ...x, id: String(x._id) })),
      ...viewer,
      configuration: { storage: storage.constructor.name !== "UnconfiguredStorageAdapter", payments: payments.configured },
    });
  }),
);
router.get(
  "/videos",
  asyncRoute(async (req, res) => {
    const q = String(req.query.q || "").slice(0, 100),
      page = Math.max(1, Number(req.query.page) || 1),
      take = Math.min(50, Math.max(1, Number(req.query.limit) || 20)),
      filter = {
        status: "PUBLISHED",
        ...(q ? { $or: [{ title: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") }, { description: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") }] } : {}),
      };
    if (req.query.category) {
      const category = await Category.findOne({ slug: String(req.query.category) });
      filter.categoryId = category?._id || null;
    }
    const [docs, total, creatorDocs] = await Promise.all([
        Video.find(filter)
          .sort(req.query.sort === "popular" ? { publishedAt: -1 } : { publishedAt: -1 })
          .skip((page - 1) * take)
          .limit(take)
          .populate("categoryId")
          .lean(),
        Video.countDocuments(filter),
        CreatorProfile.find({ active: true }).lean(),
      ]),
      creators = await enrichCreators(creatorDocs),
      items = await enrichVideos(docs, creators, req.user);
    res.json({ items, page, total, pages: Math.ceil(total / take) });
  }),
);
router.get(
  "/videos/:id",
  asyncRoute(async (req, res) => {
    const video = await Video.findById(id(req.params.id)).populate("categoryId").lean();
    if (!video || (!["PUBLISHED", "READY"].includes(video.status) && String(req.user?.creator?._id) !== String(video.creatorId) && req.user?.role !== "ADMIN"))
      throw new HttpError(404, "NOT_FOUND", "Video not found.");
    res.json(publicVideo(video));
  }),
);
router.get(
  "/videos/:id/playback",
  asyncRoute(async (req, res) => {
    const video = await Video.findById(id(req.params.id)).lean();
    if (!video || !["PUBLISHED", "READY"].includes(video.status)) throw new HttpError(404, "NOT_FOUND", "Video not found.");
    if (req.user?.role !== "ADMIN") {
      const activeCreator = await CreatorProfile.exists({
        _id: video.creatorId,
        active: true,
      });

      if (!activeCreator || video.status !== "PUBLISHED" || video.visibility === "PRIVATE") {
        throw new HttpError(404, "NOT_FOUND", "Video is not available.");
      }
    }

    const albumAccess = await requireAlbumAccess(req.user, video);

    if (!video.albumId && video.visibility === "PREMIUM") {
      if (req.user?.role !== "ADMIN") {
        const entitled = req.user
          ? await Subscription.exists({
              userId: req.user._id,
              creatorId: video.creatorId,
              status: "ACTIVE",

              $or: [{ currentPeriodEnd: null }, { currentPeriodEnd: { $gt: new Date() } }],
            })
          : null;

        if (!entitled) {
          throw new HttpError(403, "SUBSCRIPTION_REQUIRED", "Active membership is required.");
        }
      }
    }

    const privateAlbumVideo = Boolean(video.albumId) && albumAccess.albumAccessType !== "FREE";

    if (privateAlbumVideo && video.sourceType !== "CLOUD_UPLOAD") {
      throw new HttpError(403, "PRIVATE_STORAGE_REQUIRED", "Restricted albums require private video storage.");
    }

    res.set("Cache-Control", "private, no-store");
    if (video.sourceType === "STREAMTAPE") {
      if (!video.embedUrl || !video.externalUrl) throw new HttpError(404, "EXTERNAL_VIDEO_UNAVAILABLE", "The Streamtape video link is missing or was removed.");
      return res.json({ sourceType: "STREAMTAPE", embedUrl: video.embedUrl, fallbackUrl: video.externalUrl, progressTracking: false, privacyNotice: "A public Streamtape link is not private media." });
    }
    if (video.sourceType === "EXTERNAL_URL") {
      if (!video.externalUrl) throw new HttpError(404, "EXTERNAL_VIDEO_UNAVAILABLE", "The external video is unavailable.");
      return res.json({ sourceType: "EXTERNAL_URL", url: video.externalUrl, format: video.externalUrl.split("?")[0].endsWith(".m3u8") ? "hls" : "mp4" });
    }
    const asset = await VideoAsset.findOne({ videoId: video._id, kind: { $in: ["hls", "source"] } })
      .sort({ kind: 1 })
      .lean();
    if (!asset) throw new HttpError(404, "VIDEO_UNAVAILABLE", "This video has no playable media asset.");
    if (privateAlbumVideo) {
      const source = await VideoAsset.findOne({
        videoId: video._id,
        kind: "source",
      }).lean();

      if (!source?.storageKey || source.playbackUrl) {
        throw new HttpError(404, "VIDEO_UNAVAILABLE", "Private video source not available.");
      }

      return res.json({
        sourceType: "CLOUD_UPLOAD",

        ...(await storage.getPlaybackUrl({
          storageKey: source.storageKey,
          privateMedia: true,
        })),
      });
    }
    if (asset.playbackUrl) return res.json({ sourceType: "CLOUD_UPLOAD", url: asset.playbackUrl, expiresIn: null });
    res.json({ sourceType: "CLOUD_UPLOAD", ...(await storage.getPlaybackUrl({ storageKey: asset.storageKey })) });
  }),
);

router.put(
  "/me/favorites/:videoId",
  requireAuth,
  asyncRoute(async (req, res) => {
    await Favorite.updateOne({ userId: req.user._id, videoId: id(req.params.videoId) }, { $setOnInsert: { userId: req.user._id, videoId: req.params.videoId } }, { upsert: true });
    res.status(204).end();
  }),
);
router.delete(
  "/me/favorites/:videoId",
  requireAuth,
  asyncRoute(async (req, res) => {
    await Favorite.deleteOne({ userId: req.user._id, videoId: id(req.params.videoId) });
    res.status(204).end();
  }),
);
router.put(
  "/me/follows/:creatorId",
  requireAuth,
  asyncRoute(async (req, res) => {
    await Follow.updateOne({ userId: req.user._id, creatorId: id(req.params.creatorId) }, { $setOnInsert: { userId: req.user._id, creatorId: req.params.creatorId } }, { upsert: true });
    res.status(204).end();
  }),
);
router.delete(
  "/me/follows/:creatorId",
  requireAuth,
  asyncRoute(async (req, res) => {
    await Follow.deleteOne({ userId: req.user._id, creatorId: id(req.params.creatorId) });
    res.status(204).end();
  }),
);
router.put(
  "/me/history/:videoId",
  requireAuth,
  asyncRoute(async (req, res) => {
    const data = z.object({ progressSeconds: z.number().int().min(0).max(86400), completed: z.boolean().default(false) }).parse(req.body);
    await WatchHistory.updateOne({ userId: req.user._id, videoId: id(req.params.videoId) }, { $set: { ...data, lastWatchedAt: new Date() } }, { upsert: true });
    res.status(204).end();
  }),
);
router.delete(
  "/me/history",
  requireAuth,
  asyncRoute(async (req, res) => {
    await WatchHistory.deleteMany({ userId: req.user._id });
    res.status(204).end();
  }),
);
router.patch(
  "/me",
  requireAuth,
  asyncRoute(async (req, res) => {
    const data = z
        .object({
          name: z.string().min(2).max(80).optional(),
          username: z
            .string()
            .regex(/^[a-z0-9_]{3,30}$/)
            .optional(),
          avatarUrl: z.string().url().nullable().optional(),
        })
        .parse(req.body),
      user = await User.findByIdAndUpdate(req.user._id, { $set: data }, { new: true, runValidators: true });
    res.json(publicUser(user));
  }),
);

router.post("/creators", requireRole("ADMIN"), (_req, res) => {
  res.status(403).json({
    error: {
      message: "Create models through the admin dashboard.",
    },
  });
});

router.get(
  "/creator/videos/manage",
  requireRole("ADMIN"),
  asyncRoute(async (req, res) => {
    const where = req.user.role === "ADMIN" ? {} : { creatorId: req.user.creator?._id },
      docs = await Video.find(where).sort({ updatedAt: -1 }).populate("categoryId").lean(),
      assets = await VideoAsset.find({ videoId: { $in: docs.map((x) => x._id) } }).lean();
    res.json(
      docs.map((v) => ({
        ...publicVideo(v),
        externalUrl: v.externalUrl,
        externalVideoId: v.externalVideoId,
        embedUrl: v.embedUrl,
        assets: assets.filter((a) => String(a.videoId) === String(v._id)).map((a) => ({ id: String(a._id), kind: a.kind, mimeType: a.mimeType })),
      })),
    );
  }),
);
router.post(
  "/creator/videos",
  requireRole("ADMIN"),
  asyncRoute(async (req, res) => {
    const data = z
        .object({
          title: z.string().min(2).max(160),
          description: z.string().max(5000).default(""),
          categoryId: z.string().optional(),
          creatorId: z.string().optional(),
          thumbnailUrl: z.string().url().optional(),
          visibility: z.enum(["FREE", "PREMIUM", "UNLISTED", "PRIVATE"]).default("FREE"),
          sourceType: z.enum(["CLOUD_UPLOAD", "STREAMTAPE", "EXTERNAL_URL"]).default("CLOUD_UPLOAD"),
          streamtapeUrl: z.string().optional(),
          externalUrl: z.string().optional(),
          mimeType: z.enum(["video/mp4", "video/webm", "video/quicktime"]).optional(),
          bytes: z
            .number()
            .int()
            .positive()
            .lt(80 * 1024 * 1024, "Video must be less than 80 MB.")
            .optional(),
          status: z.enum(["DRAFT", "PUBLISHED"]).default("DRAFT"),
        })
        .parse(req.body),
      creatorId = req.user.role === "ADMIN" ? id(data.creatorId) : req.user.creator?._id;
    if (!creatorId) throw new HttpError(403, "CREATOR_REQUIRED", "Create a creator profile first.");
    const base = {
      creatorId,
      categoryId: data.categoryId ? id(data.categoryId) : null,
      title: data.title,
      description: data.description,
      thumbnailUrl: data.thumbnailUrl,
      visibility: data.visibility,
      sourceType: data.sourceType,
      slug: `${slugify(data.title)}-${opaqueToken(5).toLowerCase()}`,
    };
    if (data.sourceType === "STREAMTAPE") {
      const p = parseStreamtapeUrl(data.streamtapeUrl),
        video = await Video.create({
          ...base,
          externalUrl: p.normalizedUrl,
          externalVideoId: p.videoId,
          embedUrl: p.embedUrl,
          status: data.status,
          publishedAt: data.status === "PUBLISHED" ? new Date() : null,
        });
      return res.status(201).json({ video, upload: null, preview: { embedUrl: p.embedUrl, fallbackUrl: p.normalizedUrl } });
    }
    if (data.sourceType === "EXTERNAL_URL") {
      const p = parseExternalVideoUrl(data.externalUrl),
        video = await Video.create({ ...base, externalUrl: p.url, status: data.status, publishedAt: data.status === "PUBLISHED" ? new Date() : null });
      return res.status(201).json({ video, upload: null });
    }
    if (!data.mimeType || !data.bytes) throw new HttpError(400, "CLOUD_FILE_REQUIRED", "Choose a supported video file for cloud upload.");
    const video = await Video.create({ ...base, status: "PENDING" });
    try {
      const init = await storage.initializeUpload({ creatorId: String(creatorId), videoId: String(video._id) }),
        upload = await storage.createPresignedUploadUrl({ ...init, mimeType: data.mimeType, bytes: data.bytes });
      await VideoAsset.create({ videoId: video._id, kind: "source", storageKey: init.storageKey, mimeType: data.mimeType, bytes: data.bytes });
      video.status = "UPLOADING";
      await video.save();
      return res.status(201).json({ video, upload });
    } catch (error) {
      await Video.deleteOne({ _id: video._id });
      throw error;
    }
  }),
);
router.post(
  "/creator/videos/:id/complete",
  requireRole("ADMIN"),
  asyncRoute(async (req, res) => {
    const video = await Video.findById(id(req.params.id));
    if (video.albumId) {
      throw new HttpError(409, "ALBUM_ASSIGNMENT", "Remove this video from its album first.");
    }
    if (!video || (req.user.role !== "ADMIN" && String(video.creatorId) !== String(req.user.creator?._id))) throw new HttpError(404, "NOT_FOUND", "Video not found.");
    const asset = await VideoAsset.findOne({ videoId: video._id, kind: "source" });
    if (!asset) throw new HttpError(404, "ASSET_NOT_FOUND", "Upload asset not found.");
    const metadata = await storage.completeUpload({ storageKey: asset.storageKey });
    if (!Number.isFinite(metadata.bytes) || metadata.bytes <= 0 || metadata.bytes >= 80 * 1024 * 1024) {
      throw new HttpError(400, "VIDEO_SIZE_INVALID", "Uploaded video must be less than 80 MB.");
    }

    asset.bytes = metadata.bytes;
    asset.mimeType = metadata.mimeType;
    await asset.save();
    await VideoProcessingJob.create({ videoId: video._id, provider: process.env.VIDEO_PROCESSING_PROVIDER || null });
    video.status = process.env.VIDEO_PROCESSING_PROVIDER ? "PROCESSING" : "READY";
    await video.save();
    res.json(video);
  }),
);
router.patch(
  "/creator/videos/:id",
  requireRole("ADMIN"),
  asyncRoute(async (req, res) => {
    const current = await Video.findById(id(req.params.id));

    if (!current || (req.user.role !== "ADMIN" && String(current.creatorId) !== String(req.user.creator?._id))) {
      throw new HttpError(404, "NOT_FOUND", "Video not found.");
    }

    if (current.albumId) {
      throw new HttpError(409, "ALBUM_ASSIGNMENT", "Remove this video from its album before editing.");
    }
    const data = z
        .object({
          title: z.string().min(2).max(160).optional(),
          description: z.string().max(5000).optional(),
          categoryId: z.string().nullable().optional(),
          visibility: z.enum(["FREE", "PREMIUM", "UNLISTED", "PRIVATE"]).optional(),
          sourceType: z.enum(["CLOUD_UPLOAD", "STREAMTAPE", "EXTERNAL_URL"]).optional(),
          streamtapeUrl: z.string().optional(),
          externalUrl: z.string().optional(),
          status: z.enum(["DRAFT", "PUBLISHED"]).optional(),
          thumbnailUrl: z.string().url().nullable().optional(),
        })
        .parse(req.body),
      sourceType = data.sourceType || current.sourceType;
    let source = { sourceType };
    if (sourceType === "STREAMTAPE") {
      const p = parseStreamtapeUrl(data.streamtapeUrl || current.externalUrl);
      source = { sourceType, externalUrl: p.normalizedUrl, externalVideoId: p.videoId, embedUrl: p.embedUrl };
    } else if (sourceType === "EXTERNAL_URL") {
      const p = parseExternalVideoUrl(data.externalUrl || current.externalUrl);
      source = { sourceType, externalUrl: p.url, externalVideoId: null, embedUrl: null };
    } else {
      if (!(await VideoAsset.exists({ videoId: current._id })) && current.sourceType !== "CLOUD_UPLOAD")
        throw new HttpError(409, "CLOUD_UPLOAD_REQUIRED", "Upload a cloud video before switching to Cloud Upload.");
      source = { sourceType, externalUrl: null, externalVideoId: null, embedUrl: null };
    }
    if (data.status === "PUBLISHED" && sourceType === "CLOUD_UPLOAD" && !["READY", "DRAFT", "PUBLISHED"].includes(current.status))
      throw new HttpError(409, "VIDEO_NOT_READY", "Video cannot be published until processing succeeds.");
    Object.assign(current, Object.fromEntries(Object.entries({ ...data, ...source }).filter(([, v]) => v !== undefined)));
    if (data.categoryId !== undefined) current.categoryId = data.categoryId ? id(data.categoryId) : null;
    if (data.status === "PUBLISHED") current.publishedAt = current.publishedAt || new Date();
    if (data.status === "DRAFT") current.publishedAt = null;
    await current.save();
    res.json(current);
  }),
);
router.delete(
  "/creator/videos/:id",
  requireRole("ADMIN"),
  asyncRoute(async (req, res) => {
    const video = await Video.findById(id(req.params.id));
    if (!video || (req.user.role !== "ADMIN" && String(video.creatorId) !== String(req.user.creator?._id))) throw new HttpError(404, "NOT_FOUND", "Video not found.");
    const assets = await VideoAsset.find({ videoId: video._id }).lean();
    for (const asset of assets) if (asset.storageKey) await storage.deleteVideo({ storageKey: asset.storageKey });
    await Promise.all([
      Video.deleteOne({ _id: video._id }),
      VideoAsset.deleteMany({ videoId: video._id }),
      Favorite.deleteMany({ videoId: video._id }),
      WatchHistory.deleteMany({ videoId: video._id }),
      VideoProcessingJob.deleteMany({ videoId: video._id }),
    ]);
    await audit(req, "video.delete", "Video", video._id);
    res.status(204).end();
  }),
);

router.post(
  "/subscriptions/checkout",
  requireAuth,
  asyncRoute(async (req, res) => {
    const plan = await SubscriptionPlan.findById(id(z.string().parse(req.body.planId))).lean();
    if (!plan || !plan.active) throw new HttpError(404, "PLAN_NOT_FOUND", "Subscription plan not found.");
    const subscription = await Subscription.findOneAndUpdate(
        { userId: req.user._id, creatorId: plan.creatorId },
        { $set: { planId: plan._id, status: "PENDING" } },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      ),
      payment = await Payment.create({
        userId: req.user._id,
        subscriptionId: subscription._id,
        provider: process.env.PAYMENT_PROVIDER || "unconfigured",
        amountMinor: plan.priceMinor,
        currency: plan.currency,
        idempotencyKey: opaqueToken(),
      }),
      checkout = await payments.createCheckout({ amountMinor: plan.priceMinor, currency: plan.currency, receipt: String(payment._id) });
    payment.providerOrderId = checkout.id;
    await payment.save();
    res.status(201).json({ checkout, paymentId: String(payment._id) });
  }),
);
router.post(
  "/subscriptions/:id/cancel",
  requireAuth,
  asyncRoute(async (req, res) => {
    const sub = await Subscription.findOneAndUpdate({ _id: id(req.params.id), userId: req.user._id }, { $set: { cancelAtPeriodEnd: true } }, { new: true });
    if (!sub) throw new HttpError(404, "NOT_FOUND", "Subscription not found.");
    res.json(sub);
  }),
);
router.post(
  "/webhooks/razorpay",
  asyncRoute(async (req, res) => {
    if (payments.constructor.name !== "RazorpayAdapter" || !payments.configured) throw new HttpError(503, "PAYMENTS_NOT_CONFIGURED", "Razorpay is not configured.");
    if (!payments.verifyWebhook(req.rawBody, req.get("x-razorpay-signature"))) throw new HttpError(400, "WEBHOOK_SIGNATURE_INVALID", "Invalid webhook signature.");
    const event = req.body,
      externalId = z.string().parse(event.event ? `${event.event}:${event.payload?.payment?.entity?.id || event.payload?.order?.entity?.id}` : undefined);
    let record = await WebhookEvent.findOne({ provider: "razorpay", externalId });
    if (record?.processedAt) return res.status(204).end();
    record = record || (await WebhookEvent.create({ provider: "razorpay", externalId, payload: event }));
    if (event.event === "payment.captured") {
      const e = event.payload.payment.entity,
        payment = await Payment.findOne({ providerOrderId: e.order_id });
      if (!payment) throw new HttpError(404, "PAYMENT_NOT_FOUND", "Payment record not found.");
      payment.status = "PAID";
      payment.providerPaymentId = e.id;
      payment.raw = e;
      await payment.save();
      if (payment.subscriptionId)
        await Subscription.updateOne(
          { _id: payment.subscriptionId },
          { $set: { status: "ACTIVE", provider: "razorpay", currentPeriodStart: new Date(), currentPeriodEnd: new Date(Date.now() + 30 * 86400000) } },
        );
    }
    record.processedAt = new Date();
    await record.save();
    res.status(204).end();
  }),
);

router.get(
  "/creator/analytics",
  requireRole("ADMIN"),
  asyncRoute(async (req, res) => {
    const creatorId = req.user.creator?._id,
      [videos, subscribers, revenue] = await Promise.all([
        Video.find({ creatorId }).lean(),
        Subscription.countDocuments({ creatorId, status: "ACTIVE" }),
        Payment.aggregate([
          { $match: { status: "PAID" } },
          { $lookup: { from: "subscriptions", localField: "subscriptionId", foreignField: "_id", as: "subscription" } },
          { $unwind: "$subscription" },
          { $match: { "subscription.creatorId": creatorId } },
          { $group: { _id: null, total: { $sum: "$amountMinor" } } },
        ]),
      ]);
    const counts = await Promise.all(
      videos.map(async (v) => ({
        id: String(v._id),
        title: v.title,
        status: v.status,
        _count: { history: await WatchHistory.countDocuments({ videoId: v._id }), favorites: await Favorite.countDocuments({ videoId: v._id }) },
      })),
    );
    res.json({ videos: counts, subscribers, revenueMinor: revenue[0]?.total || 0 });
  }),
);
router.get(
  "/admin/overview",
  requireRole("ADMIN"),
  asyncRoute(async (_req, res) => {
    const [users, creators, videos, activeSubscriptions, revenue] = await Promise.all([
      User.countDocuments(),
      CreatorProfile.countDocuments(),
      Video.countDocuments(),
      Subscription.countDocuments({ status: "ACTIVE" }),
      Payment.aggregate([{ $match: { status: "PAID" } }, { $group: { _id: null, total: { $sum: "$amountMinor" } } }]),
    ]);
    res.json({ users, creators, videos, activeSubscriptions, revenueMinor: revenue[0]?.total || 0 });
  }),
);
router.get(
  "/admin/users",
  requireRole("ADMIN"),
  asyncRoute(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1),
      users = await User.find()
        .sort({ createdAt: -1 })
        .skip((page - 1) * 50)
        .limit(50)
        .lean();
    res.json(users.map(publicUser));
  }),
);
router.patch(
  "/admin/users/:id/role",
  requireRole("ADMIN"),
  asyncRoute(async (req, res) => {
    const role = z.enum(["VIEWER", "CREATOR", "ADMIN"]).parse(req.body.role),
      user = await User.findByIdAndUpdate(id(req.params.id), { $set: { role } }, { new: true, runValidators: true });
    if (!user) throw new HttpError(404, "NOT_FOUND", "User not found.");
    await audit(req, "user.role.update", "User", user._id, { role });
    res.json(publicUser(user));
  }),
);
router.get(
  "/admin/audit-logs",
  requireRole("ADMIN"),
  asyncRoute(async (_req, res) => res.json(await AuditLog.find().sort({ createdAt: -1 }).limit(100).lean())),
);

// Category validation
const categoryInput = z.object({
  name: z.string().trim().min(2).max(60),
  slug: z.string().trim().max(80).optional(),
  description: z.string().trim().max(500).default(""),
  active: z.boolean().default(true),
});

function normalizeCategory(data) {
  const slug = slugify(data.slug || data.name);

  if (!slug || slug.length > 80) {
    throw new HttpError(400, "INVALID_SLUG", "Enter a valid category slug.");
  }

  return { ...data, slug };
}

// Get all categories for admin
router.get(
  "/admin/categories",
  requireRole("ADMIN"),
  asyncRoute(async (req, res) => {
    const categories = await Category.find().sort({ name: 1 }).lean();

    res.json(
      categories.map((c) => ({
        ...c,
        id: String(c._id),
      })),
    );
  }),
);

// Create category
router.post(
  "/admin/categories",
  requireRole("ADMIN"),
  asyncRoute(async (req, res) => {
    const data = normalizeCategory(categoryInput.parse(req.body));

    const exists = await Category.exists({
      $or: [{ name: data.name }, { slug: data.slug }],
    }).collation({ locale: "en", strength: 2 });

    if (exists) {
      throw new HttpError(409, "CATEGORY_EXISTS", "Category name or slug already exists.");
    }

    let item;

    try {
      item = await Category.create(data);
    } catch (error) {
      if (error.code === 11000) {
        throw new HttpError(409, "CATEGORY_EXISTS", "Category name or slug already exists.");
      }
      throw error;
    }

    await audit(req, "category.create", "Category", item._id);

    res.status(201).json({
      ...item.toObject(),
      id: String(item._id),
    });
  }),
);

// Update category
router.patch(
  "/admin/categories/:id",
  requireRole("ADMIN"),
  asyncRoute(async (req, res) => {
    const categoryId = id(req.params.id);
    const current = await Category.findById(categoryId);

    if (!current) {
      throw new HttpError(404, "NOT_FOUND", "Category not found.");
    }

    const data = normalizeCategory(categoryInput.parse(req.body));

    const exists = await Category.exists({
      _id: { $ne: categoryId },
      $or: [{ name: data.name }, { slug: data.slug }],
    }).collation({ locale: "en", strength: 2 });

    if (exists) {
      throw new HttpError(409, "CATEGORY_EXISTS", "Category name or slug already exists.");
    }

    const oldName = current.name;

    Object.assign(current, data);

    try {
      await current.save();
    } catch (error) {
      if (error.code === 11000) {
        throw new HttpError(409, "CATEGORY_EXISTS", "Category name or slug already exists.");
      }
      throw error;
    }

    if (oldName !== current.name) {
      await CreatorProfile.updateMany({ category: oldName }, { $set: { category: current.name } });
    }

    await audit(req, "category.update", "Category", current._id);

    res.json({
      ...current.toObject(),
      id: String(current._id),
    });
  }),
);

// Delete category
router.delete(
  "/admin/categories/:id",
  requireRole("ADMIN"),
  asyncRoute(async (req, res) => {
    const categoryId = id(req.params.id);
    const category = await Category.findById(categoryId);

    if (!category) {
      throw new HttpError(404, "NOT_FOUND", "Category not found.");
    }

    const [hasVideos, hasCreators] = await Promise.all([Video.exists({ categoryId }), CreatorProfile.exists({ category: category.name })]);

    if (hasVideos || hasCreators) {
      throw new HttpError(409, "CATEGORY_IN_USE", "Reassign associated videos and creators first.");
    }

    await Category.deleteOne({ _id: categoryId });

    await audit(req, "category.delete", "Category", categoryId);

    res.status(204).end();
  }),
);

router.use("/admin/creators", adminCreatorsRouter);
router.use(adminImagesRouter);
router.use(adminAlbumsRouter);
router.use(albumExtrasRouter);

export default router;
