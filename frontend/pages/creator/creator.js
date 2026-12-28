import { context, empty } from "../shared.js";

import { compact, money } from "../../js/utils/formatters.js";

import { socialLinks } from "../../js/data/socials.js";

import { escapeHtml } from "../../js/utils/helpers.js";

import { renderCreatorMedia } from "./media.js";
import { renderCreatorAlbums } from "./albums.js";

export function renderCreator(state, params) {
  const c = context(state);

  const creator = c.creator(params.id);

  if (!creator) {
    return empty("◇", "Creator not found", "This profile may have been removed.");
  }

  const tab = params.tab === "videos" ? "media" : params.tab || "media";

  const videos = c.published.filter((video) => video.creatorId === creator.id);

  const totalLikes = videos.reduce((sum, video) => sum + video.likes, 0);

  const totalViews = videos.reduce((sum, video) => sum + video.views, 0);

  const links = socialLinks(creator);

  const tabs = [
    ["media", "Media"],
    ["albums", "Albums"],
    ["about", "About"],
    ["memberships", "Memberships"],
  ];

  return `

    <section class="profile-hero"
      style="--cover:url('${escapeHtml(creator.cover)}')">

      <div class="profile-row">

        <img
          src="${escapeHtml(creator.avatar)}"
          alt="${escapeHtml(creator.name)}">

        <div>

          <div class="eyebrow">
            ${creator.verified ? "Verified creator" : "Creator"}
          </div>

          <h1>
            ${escapeHtml(creator.name)}
          </h1>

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

              ${state.user.following.includes(creator.id) ? "Following" : "Follow"}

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


    ${
      tab === "media"
        ? renderCreatorMedia(state, creator, videos, c.card, params)
        : tab === "albums"
          ? renderCreatorAlbums(state, creator)
          : tab === "about"
            ? `

        <section class="section">

          <div class="section-head">

            <h2>Creator Albums</h2>

          </div>

          <div class="media-empty">

            <span>◇</span>

            <h3>No albums published yet</h3>

            <p>Exclusive collections coming soon.</p>

          </div>

        </section>

      `
            : tab === "about"
              ? `

        <section class="section panel creator-about">

          <div class="about-heading">

            <div>

              <h2>
                About ${escapeHtml(creator.name)}
              </h2>

              <p>
                ${escapeHtml(creator.bio || "")}
              </p>

            </div>

            ${
              links
                ? `

              <nav class="social-links"
                   aria-label="Creator social profiles">

                ${links}

              </nav>

            `
                : ""
            }

          </div>

          <div class="profile-stats">

            <span>
              <b>${compact(creator.followers)}</b>
              Followers
            </span>

            <span>
              <b>${compact(creator.subscribers)}</b>
              Members
            </span>

            <span>
              <b>${videos.length}</b>
              Videos
            </span>

            <span>
              <b>${compact(totalLikes)}</b>
              Total likes
            </span>

            <span>
              <b>${compact(totalViews)}</b>
              Total views
            </span>

          </div>

        </section>

      `
              : `

        <section class="section">

          <div class="plans">

            ${creator.tiers
              .map(
                (tier, i) => `

              <article class="plan
                ${i === 1 ? "featured" : ""}">

                <h3>
                  ${escapeHtml(tier.name)}
                </h3>

                <div class="price">

                  ${money(tier.price)}
                  <small>/mo</small>

                </div>

                <ul>

                  ${tier.features
                    .map(
                      (feature) => `

                    <li>
                      ${escapeHtml(feature)}
                    </li>

                  `,
                    )
                    .join("")}

                </ul>

                <button

                  class="btn
                    ${i === 1 ? "btn-primary" : ""}"

                  data-subscribe="${creator.id}|${tier.id}|${tier.level}">

                  Choose ${escapeHtml(tier.name)}

                </button>

              </article>

            `,
              )
              .join("")}

          </div>

        </section>

      `
    }

  `;
}
