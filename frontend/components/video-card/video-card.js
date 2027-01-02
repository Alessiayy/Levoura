import { escapeHtml } from "../../js/utils/helpers.js";
import { accessLabel } from "../../js/utils/formatters.js";
export function videoCard(video, { creator, user, canAccess, progress } = {}) {
  const favorite = user.favorites.includes(video.id);
  return `<article class="video-card" data-open-video="${video.id}" tabindex="0"><div class="thumb"><img loading="lazy" alt="${escapeHtml(video.title)}" src="${escapeHtml(video.thumbnail)}"><span class="badge">
${video.albumId ? "Album Exclusive" : accessLabel(video.accessLevel)}
</span><span class="duration">${video.duration}</span>${
    !canAccess(video)
      ? `
    <span class="levoura-lock-layer levoura-video-lock">
      <span class="levoura-lock"></span>
    </span>
  `
      : ""
  }<div class="card-actions"><button class="mini-btn" data-favorite="${video.id}" aria-label="Toggle favorite">${favorite ? "♥" : "♡"}</button></div></div><div class="video-info"><h3>${escapeHtml(video.title)}</h3><div class="meta">${escapeHtml(creator?.name || "Unknown")} · ${escapeHtml(video.category)}</div>${progress != null ? `<div class="progress"><i style="width:${progress}%"></i></div>` : ""}</div></article>`;
}
