import { Album, AlbumPurchase } from "../models/albums.js";
import { Subscription } from "../models/index.js";
import { HttpError } from "../lib/errors.js";

export async function canAccessAlbum(user, album) {
  if (user?.role === "ADMIN") return true;

  if (!album || album.status !== "PUBLISHED") {
    return false;
  }

  if (album.accessType === "PRIVATE") return false;

  if (album.accessType === "FREE") return true;

  if (!user) return false;

  if (album.accessType === "PREMIUM") {
    return Boolean(
      await Subscription.exists({
        userId: user._id,
        creatorId: album.creatorId,
        status: "ACTIVE",
        currentPeriodEnd: { $gt: new Date() },
      }),
    );
  }

  if (album.accessType === "PAID") {
    return Boolean(
      await AlbumPurchase.exists({
        albumId: album._id,
        userId: user._id,
        status: "PAID",
      }),
    );
  }

  return false;
}

export async function albumAccessInfo(user, media) {
  if (!media.albumId) return {};

  const album = await Album.findById(media.albumId).lean();

  const valid = album && String(album.creatorId) === String(media.creatorId);

  return {
    albumId: String(media.albumId),

    albumTitle: valid ? album.title : "",

    albumAccessType: valid ? album.accessType : "PRIVATE",

    albumPriceMinor: valid ? album.priceMinor : 0,

    albumStatus: valid ? album.status : "DRAFT",

    albumLocked: !valid || !(await canAccessAlbum(user, album)),
  };
}

export async function requireAlbumAccess(user, media) {
  const access = await albumAccessInfo(user, media);

  if (access.albumLocked) {
    throw new HttpError(403, "ALBUM_ACCESS_REQUIRED", "Unlock this album to access its content.");
  }

  return access;
}
