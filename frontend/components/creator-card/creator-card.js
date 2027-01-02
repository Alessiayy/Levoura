import { escapeHtml } from "../../js/utils/helpers.js";
import { compact } from "../../js/utils/formatters.js";
export function creatorCard(creator, user) {
  const followed = user.following.includes(creator.id);
  return `<article class="creator-card"><button class="creator-hit" data-open-creator="${creator.id}"><img loading="lazy" alt="${escapeHtml(creator.name)}" src="${escapeHtml(creator.avatar)}">
<strong class="creator-name-row">
  <span class="creator-name">
    ${escapeHtml(creator.name)}
  </span>

  ${
    creator.verified
      ? `<span class="creator-verified"
               title="Verified Creator"
               aria-label="Verified Creator">✓</span>`
      : ""
  }
</strong>
<small>${escapeHtml(creator.category)} · ${compact(creator.followers)}</small></button><button class="follow-mini" data-follow="${creator.id}">${followed ? "Following" : "Follow"}</button></article>`;
}
