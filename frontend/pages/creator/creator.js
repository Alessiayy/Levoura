import { context, empty } from "../shared.js";
import { compact, money } from "../../js/utils/formatters.js";
import { socialLinks } from "../../js/data/socials.js";
import { escapeHtml } from "../../js/utils/helpers.js";

import { renderCreatorMedia } from "./media.js";
import { renderCreatorAlbums } from "./albums.js";

function renderAbout(state, creator) {
  const links = socialLinks(creator);

  return `
    <section class="section creator-about-page">

      <div class="creator-about-card">

        <div class="creator-about-heading">

          <img src="${escapeHtml(creator.avatar || "")}"
               class="creator-about-avatar"
               alt="${escapeHtml(creator.name)}">

          <div>

            <h2>${escapeHtml(creator.name)}</h2>

            <p>${escapeHtml(creator.username)}</p>

            <span class="creator-verification-badge">
              ${creator.verified ? "✓ Verified Creator" : "Creator"}
            </span>

          </div>

        </div>

        <div class="creator-about-bio">

          <h3>Biography</h3>

          <p>${escapeHtml(creator.bio || "No biography added yet.")}</p>

        </div>

        <div class="creator-about-details">

          <div class="creator-detail-item">

            <small>Display Name</small>

            <strong>${escapeHtml(creator.name)}</strong>

          </div>

          <div class="creator-detail-item">

            <small>Username</small>

            <strong>${escapeHtml(creator.username)}</strong>

          </div>

          <div class="creator-detail-item">

            <small>Category</small>

            <strong>
              ${escapeHtml(creator.category || "Creator")}
            </strong>

          </div>

          <div class="creator-detail-item">

            <small>Verification</small>

            <strong>
              ${creator.verified ? "Verified" : "Not Verified"}
            </strong>

          </div>

          ${
            state.user.role === "ADMIN"
              ? `

            <div class="creator-detail-item">

              <small>Account Status</small>

              <strong>
                ${creator.active !== false ? "Active" : "Inactive"}
              </strong>

            </div>

          `
              : ""
          }

        </div>

        ${
          links
            ? `

          <div class="creator-about-socials">

            <h3>Social Media</h3>

            <nav class="social-links"
                 aria-label="Creator social profiles">

              ${links}

            </nav>

          </div>

        `
            : ""
        }

        <div class="creator-about-stats">

          <div>

            <strong>${compact(creator.followers)}</strong>

            <small>Followers</small>

          </div>

          <div>

            <strong>${compact(creator.subscribers)}</strong>

            <small>Members</small>

          </div>

        </div>

      </div>

    </section>
  `;
}

function renderMemberships(creator) {
  const tiers = creator.tiers || [];

  return `
    <section class="section">

      ${
        tiers.length
          ? `

        <div class="plans">

          ${tiers
            .map(
              (tier, i) => `

            <article class="plan
              ${i === 1 ? "featured" : ""}">

              <h3>${escapeHtml(tier.name)}</h3>

              <div class="price">

                ${money(tier.price)}

                <small>/mo</small>

              </div>

              <ul>

                ${(tier.features || [])
                  .map(
                    (feature) => `
                    <li>${escapeHtml(feature)}</li>
                  `,
                  )
                  .join("")}

              </ul>

              <button class="btn
                ${i === 1 ? "btn-primary" : ""}"

                data-subscribe="${creator.id}|${tier.id}|${tier.level}">

                Choose ${escapeHtml(tier.name)}

              </button>

            </article>

          `,
            )
            .join("")}

        </div>

      `
          : `

        <div class="media-empty">

          <h3>No memberships available</h3>

          <p>Membership plans will appear here.</p>

        </div>

      `
      }

    </section>
  `;
}

export function renderCreator(state, params) {
  const c = context(state);

  const creator = c.creator(params.id);

  if (!creator) {
    return empty("◇", "Creator not found", "This profile may have been removed.");
  }

  const tab = params.tab === "videos" ? "media" : params.tab || "media";

  const videos = c.published.filter((video) => video.creatorId === creator.id);

  const tabs = [
    ["media", "Media"],
    ["albums", "Albums"],
    ["about", "About"],
    ["memberships", "Memberships"],
  ];

  let content = "";

  switch (tab) {
    case "albums":
      content = renderCreatorAlbums(state, creator);

      break;

    case "about":
      content = renderAbout(state, creator);

      break;

    case "memberships":
      content = renderMemberships(creator);

      break;

    case "media":
    default:
      content = renderCreatorMedia(state, creator, videos, c.card, params);

      break;
  }

  return `
    <section class="profile-hero"
             style="--cover:url('${escapeHtml(creator.cover || "")}')">

      <div class="profile-row">

        <img src="${escapeHtml(creator.avatar || "")}"
             alt="${escapeHtml(creator.name)}">

        <div>

          <div class="eyebrow">

            ${creator.verified ? "Verified creator" : "Creator"}

          </div>

          <h1>${escapeHtml(creator.name)}</h1>

          <div>

            ${escapeHtml(creator.username)}
            · ${compact(creator.followers)} followers
            · ${compact(creator.subscribers)} members

          </div>

          <div class="actions">

            <button class="btn btn-primary"
                    data-join="${creator.id}">

              Join creator

            </button>

            <button class="btn btn-ghost"
                    data-follow="${creator.id}">

              ${(state.user.following || []).includes(creator.id) ? "Following" : "Follow"}

            </button>

          </div>

        </div>

      </div>

    </section>

    <div class="tabs">

      ${tabs
        .map(
          ([value, label]) => `

        <a class="${tab === value ? "active" : ""}"
           href="#creator?id=${creator.id}&tab=${value}">

          ${label}

        </a>

      `,
        )
        .join("")}

    </div>

    ${content}
  `;
}
