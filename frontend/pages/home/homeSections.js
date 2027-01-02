import { escapeHtml } from "../../js/utils/helpers.js";

const esc = (value) => escapeHtml(String(value ?? ""));

const dateValue = (value) => Date.parse(value || "") || 0;

const newestFirst = (a, b) => dateValue(b.publishedAt || b.createdAt) - dateValue(a.publishedAt || a.createdAt);

function creatorUrl(creator, tab = "media") {
  return `#creator?id=${encodeURIComponent(creator.id)}&tab=${tab}`;
}

function albumUrl(creator, album) {
  return `${creatorUrl(creator)}&album=${encodeURIComponent(album.id)}`;
}

function price(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0) / 100);
}

/* Collect published content */

export function getHomeContent(state) {
  const creators = (state.creators || []).filter((creator) => creator.active !== false);

  const creatorMap = new Map(creators.map((creator) => [creator.id, creator]));

  const albums = creators
    .flatMap((creator) =>
      (state.creatorAlbums?.[creator.id] || [])

        .filter((album) => album.status === "PUBLISHED" && ["FREE", "PREMIUM", "PAID"].includes(album.accessType))

        .map((album) => ({
          ...album,
          creator,
        })),
    )
    .sort(newestFirst);

  const albumMap = new Map(albums.map((album) => [album.id, album]));

  const images = creators
    .flatMap((creator) =>
      (state.creatorImages?.[creator.id] || [])

        .filter((post) => post.status === "PUBLISHED" && ["FREE", "PREMIUM"].includes(post.visibility) && (!post.albumId || albumMap.has(post.albumId)))

        .map((post) => ({
          ...post,
          creator,
        })),
    )
    .sort(newestFirst);

  const videos = (state.videos || [])

    .filter(
      (video) =>
        String(video.status).toUpperCase() === "PUBLISHED" &&
        ["FREE", "PREMIUM"].includes(video.visibility) &&
        !video.isDemo &&
        creatorMap.has(video.creatorId) &&
        (!video.albumId || albumMap.has(video.albumId)),
    )

    .sort(newestFirst);

  return {
    creators,
    creatorMap,
    albums,
    images,
    videos,
  };
}

/* Section heading */

export function homeSection(title, subtitle, content, className = "", link = "", linkText = "View all") {
  if (!content) return "";

  return `
    <section class="home-section">

      <div class="home-section-heading">

        <div>

          <h2>${esc(title)}</h2>

          ${subtitle ? `<p>${esc(subtitle)}</p>` : ""}

        </div>

        ${
          link
            ? `
          <a class="home-section-link"
             href="${esc(link)}">

            ${esc(linkText)} →

          </a>
        `
            : ""
        }

      </div>

      <div class="${esc(className)}">

        ${content}

      </div>

    </section>
  `;
}

/* Hero banner */

export function homeHero(creator) {
  if (!creator) {
    return `
      <section class="home-featured-hero">

        <div class="home-hero-content">

          <span class="home-eyebrow">
            WELCOME TO LEVOURA
          </span>

          <h1>
            Discover something extraordinary.
          </h1>

          <p>
            Explore creators, exclusive collections
            and premium experiences.
          </p>

          <a class="btn btn-primary"
             href="#creators">

            Discover Creators

          </a>

        </div>

      </section>
    `;
  }

  return `
    <section class="home-featured-hero">

      ${
        creator.cover
          ? `

        <img class="home-hero-background"
             src="${esc(creator.cover)}"
             alt=""
             fetchpriority="high">

      `
          : ""
      }

      <div class="home-hero-content">

        <span class="home-eyebrow">

          ✦ FEATURED CREATOR

        </span>

        <div class="home-hero-profile">

          ${
            creator.avatar
              ? `
            <img src="${esc(creator.avatar)}"
                 alt="${esc(creator.name)}">
          `
              : ""
          }

          <span>

            ${esc(creator.category)}

            ${creator.verified ? " · Verified Creator" : ""}

          </span>

        </div>

        <h1>

          Discover ${esc(creator.name)}

        </h1>

        <p>

          ${esc(creator.bio || "Explore exclusive photos, videos and premium collections.")}

        </p>

        <div class="home-hero-actions">

          <a class="btn btn-primary"
             href="${creatorUrl(creator)}">

            Explore Profile

          </a>

          <a class="btn btn-ghost"
             href="${creatorUrl(creator, "memberships")}">

            View Memberships

          </a>

        </div>

      </div>

    </section>
  `;
}

/* Album card */

export function homeAlbumCard(album) {
  const locked = album.locked !== false && album.accessType !== "FREE";

  const destination = esc(albumUrl(album.creator, album));

  return `
    <article class="home-content-card home-album-card">

      <a class="home-card-link"
         href="${destination}">

        <div class="home-content-image home-album-cover">

          ${
            album.coverUrl
              ? `<img src="${esc(album.coverUrl)}"
                      loading="lazy"
                      alt="${esc(album.title)}">`
              : `<div class="home-media-placeholder">◇</div>`
          }

          <span class="cinema-badge">
            ${esc(album.accessType)}
          </span>

          ${
            locked
              ? `<span class="cinema-corner-lock">
                   <span class="levoura-lock"
                         aria-label="Locked"></span>
                 </span>`
              : ""
          }

        </div>

        <div class="home-content-info">

          <h3>${esc(album.title)}</h3>

          <span class="home-creator-link">
            ${esc(album.creator.name)}
          </span>

          <p>
            ${Number(album.imageCount || 0)} Photos ·
            ${Number(album.videoCount || 0)} Videos
          </p>

          <div class="home-content-footer">

            <strong>
              ${album.accessType === "PAID" ? price(album.priceMinor) : album.accessType === "FREE" ? "Free" : "Members only"}
            </strong>

            <span>
              ${locked ? "Locked" : "Open →"}
            </span>

          </div>

        </div>

      </a>

    </article>
  `;
}

/* Image post card */

export function homeImageCard(post) {
  const images = Array.isArray(post.images) ? post.images : [];

  const protectedContent = post.visibility === "PREMIUM" || Boolean(post.albumId);

  const locked = post.locked === true || (protectedContent && post.locked !== false);

  const destination = esc(post.albumId ? albumUrl(post.creator, { id: post.albumId }) : `${creatorUrl(post.creator)}&filter=images`);

  const label = post.albumAccessType || post.visibility || "FREE";

  return `
    <article class="home-content-card home-photo-card">

      <div class="cinema-image-frame">

        ${
          locked
            ? `
              <a class="home-content-image home-locked-image"
                 href="${destination}">

                <span class="levoura-lock"
                      aria-hidden="true"></span>

                <strong>Exclusive Content</strong>

                <small>
                  ${post.albumAccessType === "PAID" ? "Album purchase required" : "Membership required"}
                </small>

              </a>
            `
            : images.length
              ? `
                <div class="home-image-gallery"
                     data-lightbox-gallery
                     data-gallery-title="${esc(post.title)}">

                  ${images
                    .map(
                      (image, index) => `
                        <a href="${esc(image.url)}"
                           data-lightbox-image
                           aria-label="Open image ${index + 1}"
                           ${index > 0 ? "hidden" : ""}>

                          ${
                            index === 0
                              ? `<img src="${esc(image.url)}"
                                      loading="lazy"
                                      alt="${esc(post.title)}">`
                              : ""
                          }

                        </a>
                      `,
                    )
                    .join("")}

                </div>
              `
              : `
                <a class="home-content-image"
                   href="${destination}">

                  <div class="home-media-placeholder">◇</div>

                </a>
              `
        }

        <span class="cinema-badge">
          ${esc(label)}
        </span>

      </div>

      <div class="home-content-info">

        <h3>
          <a href="${destination}">
            ${esc(post.title)}
          </a>
        </h3>

        <a class="home-creator-link"
           href="${esc(creatorUrl(post.creator))}">

          ${esc(post.creator.name)}

        </a>

        <div class="home-content-footer">

          <p>
            ${Number(post.imageCount ?? images.length)} Photos
          </p>

          ${
            locked
              ? `<a class="cinema-access-link"
                    href="${destination}">
                   Unlock →
                 </a>`
              : ""
          }

        </div>

      </div>

    </article>
  `;
}
