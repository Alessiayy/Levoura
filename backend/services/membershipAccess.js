import { Subscription } from "../models/index.js";

export async function hasMembershipAccess(user, creatorId, permission) {
  if (user?.role === "ADMIN") {
    return true;
  }

  if (!user) {
    return false;
  }

  const allowed = ["accessImages", "accessVideos", "accessAlbums"];

  if (!allowed.includes(permission)) {
    return false;
  }

  const subscription = await Subscription.exists({
    userId: user._id,
    creatorId,
    status: "ACTIVE",

    currentPeriodEnd: {
      $gt: new Date(),
    },

    [permission]: {
      $ne: false,
    },
  });

  return Boolean(subscription);
}
