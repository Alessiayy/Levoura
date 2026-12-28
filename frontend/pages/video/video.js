import { context, section, empty } from "../shared.js";
import { player } from "../../components/player/player.js";
import { compact } from "../../js/utils/formatters.js";
export function renderVideo(state, params) {
  const c = context(state),
    video = state.videos.find((v) => v.id === params.id);
  if (!video || video.status !== "published") return empty("◇", "Video not found", "This video may be unavailable.");
  const creator = c.creator(video.creatorId);
  if (!creator) return empty("◇", "Creator not found", "This creator may be unavailable.");
  return `<div class="page-head"><a href="#creator?id=${creator.id}">← ${creator.name}</a><h1 class="page-title">${video.title}</h1></div><div class="player-layout"><div class="player">${
    c.canAccess(video)
      ? player(video)
      : `<div class="locked" style="--thumb:url('${video.thumbnail}')"><div><div class="lock-orb">⌾</div>
<h2>${video.albumId ? "Album Exclusive" : "Made for members."}</h2>
${
  video.albumId
    ? `
  <p>Unlock the associated album to watch this video.</p>
  <a class="btn btn-primary"
     href="#creator?id=${creator.id}&tab=albums">
    View Albums
  </a>
`
    : `
  <p>Join ${creator.name} to unlock this film.</p>
  <button class="btn btn-primary"
          data-join="${creator.id}">
    Choose membership
  </button>
`
}

</div></div>`
  }</div><aside class="panel"><div class="eyebrow">${video.category} · ${video.duration}</div><h2>${video.title}</h2><p>${video.description}</p><div class="meta-row"><span>◉ ${compact(video.views)} views</span><span>♡ ${compact(video.likes)} likes</span></div><button class="creator-line" data-open-creator="${creator.id}"><img src="${creator.avatar}"><span><strong>${creator.name} ✓</strong><small>${compact(creator.followers)} followers</small></span></button><button class="btn" data-favorite="${video.id}">${state.user.favorites.includes(video.id) ? "♥ Saved" : "♡ Save"}</button></aside></div>${section("More like this", c.published.filter((v) => v.category === video.category && v.id !== video.id).slice(0, 4), c.card)}`;
}
