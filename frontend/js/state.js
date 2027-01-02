import { createSeedData } from "./seed.js";
import { setCsrfToken } from "./api/client.js";
const PREFS_KEY = "levoura_preferences_v1";
let state = createSeedData();
const duration = (s) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "—");
function normalize(data) {
  const settings = JSON.parse(localStorage.getItem(PREFS_KEY) || "{}");
  const creators = data.creators.map((c) => ({
    id: c.id,

    name: c.displayName,

    username: `@${c.slug}`,

    category: c.category || "Creator",

    avatar: c.avatarUrl || state.user.avatar,

    cover: c.coverUrl || "",

    bio: c.bio,

    followers: c._count?.followers || 0,

    subscribers: c._count?.subscriptions || 0,

    verified: c.verified,

    active: c.active !== false,

    socials: c.socials || {},

    tiers: (c.plans || []).map((p, i) => ({
      id: p.id,

      name: p.name,

      price: p.priceMinor / 100,

      currency: p.currency || "INR",

      description: p.description || "",

      durationDays: p.durationDays || 30,

      level: i + 1,

      features: [
        ...(p.accessImages !== false ? ["Premium Images"] : []),

        ...(p.accessVideos !== false ? ["Premium Videos"] : []),

        ...(p.accessAlbums !== false ? ["Premium Albums"] : []),

        ...(p.features || []),
      ],

      featured: Boolean(p.featured),
    })),
  }));
  const videos = data.videos.map((v) => ({
    id: v.id,
    title: v.title,
    creatorId: v.creatorId,
    albumId: v.albumId || null,
    albumTitle: v.albumTitle || "",
    albumAccessType: v.albumAccessType,
    albumPriceMinor: v.albumPriceMinor || 0,
    albumLocked: v.albumLocked,
    categoryId: v.categoryId,
    category: v.category?.name || "Uncategorised",
    thumbnail: v.thumbnailUrl || "",
    duration: duration(v.durationSeconds),
    description: v.description,
    publishedAt: v.publishedAt,
    views: v._count?.history || 0,
    likes: v._count?.favorites || 0,
    accessLevel: v.visibility === "PREMIUM" ? 1 : 0,
    visibility: v.visibility,
    sourceType: v.sourceType || "CLOUD_UPLOAD",
    externalUrl: v.externalUrl || "",
    embedUrl: v.embedUrl || "",
    status: v.status.toLowerCase(),
    featured: false,
    isDemo: v.isDemo,
  }));
  const user = data.user
    ? {
        id: data.user.id,
        name: data.user.name,
        username: `@${data.user.username}`,
        email: data.user.email,
        avatar: data.user.avatarUrl || state.user.avatar,
        role: data.user.role,
        favorites: data.favorites,
        following: data.following,
        history: data.history.map((h) => ({ videoId: h.videoId, watchedAt: h.lastWatchedAt, progress: h.progressSeconds })),
        subscriptions: data.subscriptions,
        settings: { ...state.user.settings, ...settings },
      }
    : {
        ...createSeedData().user,
        settings: {
          ...state.user.settings,
          ...settings,
        },
      };
  return {
    ...state,
    offline: false,
    configuration: data.configuration,
    creators,
    videos,
    categories: data.categories,
    user,
    notifications: data.notifications.map((n) => ({ id: n.id, text: n.body, read: Boolean(n.readAt) })),
  };
}
export const store = {
  get() {
    return state;
  },
  update(mutator) {
    mutator(state);
    localStorage.setItem(PREFS_KEY, JSON.stringify(state.user.settings));
    return state;
  },
  async hydrate() {
    try {
      const response = await fetch("/api/bootstrap", { credentials: "same-origin" });
      if (!response.ok) throw new Error("API unavailable");
      const data = await response.json();
      if (["CREATOR", "ADMIN"].includes(data.user?.role)) {
        const managed = await fetch("/api/creator/videos/manage", { credentials: "same-origin" });
        if (managed.ok) {
          const items = await managed.json();
          data.videos = [...new Map([...data.videos, ...items].map((v) => [v.id, v])).values()];
        }
      }

      if (data.user?.role === "ADMIN") {
        const categoryResponse = await fetch("/api/admin/categories", { credentials: "same-origin" });

        if (!categoryResponse.ok) {
          throw new Error("Unable to load admin categories");
        }

        data.adminCategories = await categoryResponse.json();
      }

      state = normalize(data);
      state.homeHero = null;
      state.homeHeroLoaded = false;

      try {
        const heroResponse = await fetch("/api/homepage/hero", {
          credentials: "same-origin",
          cache: "no-store",
        });

        console.log("Homepage API status:", heroResponse.status);

        if (!heroResponse.ok) {
          throw new Error(`Homepage API error: ${heroResponse.status}`);
        }

        state.homeHero = await heroResponse.json();
        state.homeHeroLoaded = true;

        console.log("Homepage data:", state.homeHero);
        console.log("Homepage ready:", state.homeHeroLoaded);
      } catch (error) {
        console.error("Homepage loading error:", error);
      }

      state.creatorAlbums = {};

      await Promise.allSettled(
        state.creators.map(async (creator) => {
          const response = await fetch(`/api/creators/${creator.id}/albums`, { credentials: "same-origin" });

          if (!response.ok) return;

          state.creatorAlbums[creator.id] = await response.json();
        }),
      );
      state.creatorImages = {};

      const imageResults = await Promise.allSettled(
        state.creators.map(async (creator) => {
          const response = await fetch(`/api/creators/${creator.id}/images`, {
            credentials: "same-origin",
          });

          if (!response.ok) {
            throw new Error("Unable to load images");
          }

          return {
            creatorId: creator.id,
            posts: await response.json(),
          };
        }),
      );

      for (const result of imageResults) {
        if (result.status === "fulfilled") {
          state.creatorImages[result.value.creatorId] = result.value.posts;
        }
      }

      state.adminCreators = [];
      state.adminImages = [];

      if (data.user?.role === "ADMIN") {
        const creatorsResponse = await fetch("/api/admin/creators", { credentials: "same-origin" });

        if (!creatorsResponse.ok) {
          throw new Error("Could not load creators");
        }

        state.adminCreators = await creatorsResponse.json();
        const imagesResponse = await fetch("/api/admin/images", {
          credentials: "same-origin",
        });

        if (!imagesResponse.ok) {
          throw new Error("Unable to load image posts");
        }

        state.adminImages = await imagesResponse.json();
      }
      state.adminCategories = data.adminCategories || [];

      if (data.user) {
        const csrf = await fetch("/api/auth/csrf", { credentials: "same-origin" }).then((r) => r.json());
        setCsrfToken(csrf.csrfToken);
      }
    } catch (error) {
      console.error("State hydration failed:", error);

      state.offline = true;
      state.systemMessage = "Database unavailable. Showing four read-only samples.";
    }
    return state;
  },
  reset() {
    localStorage.removeItem(PREFS_KEY);
    state = createSeedData();
    return state;
  },
  key: PREFS_KEY,
};
