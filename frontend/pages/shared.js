import { videoCard } from "../components/video-card/video-card.js";
import { creatorCard } from "../components/creator-card/creator-card.js";
import { byId, publishedVideos } from "../js/utils/helpers.js";
export function context(state) {
  const creator = (id) => byId(state.creators, id);
  const canAccess = (video) => {
    if (state.user.role === "ADMIN") {
      return true;
    }

    if (video.albumId) {
      return video.albumLocked === false;
    }

    return (
      video.accessLevel === 0 ||
      Boolean(
        state.user.subscriptions.find(
          (s) => s.creatorId === video.creatorId && String(s.status).toUpperCase() === "ACTIVE" && s.accessVideos !== false && new Date(s.currentPeriodEnd).getTime() > Date.now(),
        ),
      )
    );
    Boolean(state.user.subscriptions.find((s) => s.creatorId === video.creatorId && s.status === "active" && s.level >= video.accessLevel));
  };

  const card = (video, progress) => videoCard(video, { creator: creator(video.creatorId), user: state.user, canAccess, progress });
  return { state, creator, canAccess, card, published: publishedVideos(state), creatorCard: (c) => creatorCard(c, state.user) };
}
export const empty = (icon, title, text) => `<div class="empty"><i>${icon}</i><h2>${title}</h2><p>${text}</p><a href="#explore" class="btn btn-primary">Explore videos</a></div>`;
export const section = (title, videos, card) =>
  `<section class="section"><div class="section-head"><h2>${title}</h2><a href="#explore">See all</a></div><div class="video-grid">${videos.map((v) => card(v)).join("")}</div></section>`;
