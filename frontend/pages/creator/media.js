import { escapeHtml } from "../../js/utils/helpers.js";

export function renderCreatorMedia(state, creator, videos, videoCard, params) {
  const filter = ["all", "images", "videos"].includes(params.filter) ? params.filter : "all";

  const albumId = params.album || "";

  const posts = (state.creatorImages?.[creator.id] || []).filter((post) => !albumId || post.albumId === albumId);

  videos = videos.filter((video) => !albumId || video.albumId === albumId);

  const filters = [
    ["all", "All Media"],
    ["images", "Images"],
    ["videos", "Videos"],
  ];

  const showImages = filter !== "videos";
  const showVideos = filter !== "images";

  return `
    <section class="section creator-media">

    ${
      albumId
        ? `
  <a class="btn"
     href="#creator?id=${creator.id}&tab=albums">
    ← Back to Albums
  </a>
`
        : ""
    }

      <div class="media-toolbar">

        <div class="media-filters">

          ${filters
            .map(
              ([value, label]) => `
            <a
              class="media-filter
                ${filter === value ? "active" : ""}"

              href="#creator?id=${creator.id}&tab=media&filter=${value}${albumId ? `&album=${encodeURIComponent(albumId)}` : ""}">

              ${label}

            </a>
          `,
            )
            .join("")}

        </div>

        ${
          state.user.role === "ADMIN"
            ? `
          <a class="btn btn-primary"
             href="#admin?view=videos">

            ＋ Manage Media

          </a>
        `
            : ""
        }

      </div>

      ${
        showImages
          ? `
        <section class="section">

          <div class="section-head">
            <h2>Images (${posts.length})</h2>
          </div>

          ${
            posts.length
              ? `

            <div class="creator-photo-grid">

              ${posts
                .map(
                  (post) => `

                <article class="creator-photo-card">

                  ${
                    post.locked
                      ? `

                    <div class="locked-media">

                      <span class="media-lock-icon">
                        🔒
                      </span>

                      <strong>
  ${post.albumId ? "Album Exclusive Content" : "Premium Content"}
</strong>

                      ${
                        post.albumAccessType === "PAID"
                          ? `

  <small>
    Album price: ₹${post.albumPriceMinor / 100}
  </small>

  <a class="btn btn-primary"
     href="#creator?id=${creator.id}&tab=albums">
    View Album
  </a>

`
                          : post.albumId && (post.albumStatus !== "PUBLISHED" || post.albumAccessType === "PRIVATE")
                            ? `

  <small>Content unavailable</small>

`
                            : `

  <button class="btn btn-primary"
          data-join="${creator.id}">
    Subscribe to Unlock
  </button>

`
                      }

                    </div>

                  `
                      : `

                    <div class="creator-gallery-images"
     data-lightbox-gallery
     data-gallery-title="${escapeHtml(post.title)}">

  ${post.images
    .map(
      (image) => `

    <a href="${escapeHtml(image.url)}"
       data-lightbox-image
       aria-label="Open gallery image">

      <img
        src="${escapeHtml(image.url)}"
        loading="lazy"
        alt="${escapeHtml(post.title)}">

      <span class="gallery-expand-icon">
        &#x26F6;
      </span>

    </a>

  `,
    )
    .join("")}

</div>

                  `
                  }

                  <div class="creator-photo-info">

                    <div class="media-post-label">
                      ${escapeHtml(post.visibility)}
                    </div>

                    <h3>
                      ${escapeHtml(post.title)}
                    </h3>

                    <p>
                      ${escapeHtml(post.description || "")}
                    </p>

                    <small>
                      ${post.imageCount || post.images.length}
                      Photos
                    </small>

                  </div>

                </article>

              `,
                )
                .join("")}

            </div>

          `
              : `

            <div class="media-empty">
              <span>◇</span>
              <h3>No images published yet</h3>
              <p>Come back soon.</p>
            </div>

          `
          }

        </section>
      `
          : ""
      }

      ${
        showVideos
          ? `

        <section class="section">

          <div class="section-head">
            <h2>Videos (${videos.length})</h2>
          </div>

          ${
            videos.length
              ? `

            <div class="video-grid">

              ${videos.map((video) => videoCard(video)).join("")}

            </div>

          `
              : `

            <div class="media-empty">

              <span>◇</span>

              <h3>No videos published yet</h3>

              <p>Come back soon.</p>

            </div>

          `
          }

        </section>

      `
          : ""
      }

    </section>
  `;
}
