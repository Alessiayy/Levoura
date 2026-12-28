import { openModal } from "../../components/modal/modal.js";
import { escapeHtml } from "../../js/utils/helpers.js";

export function renderCreatorAlbums(state, creator) {
  const albums = state.creatorAlbums?.[creator.id] || [];
  const admin = state.user.role === "ADMIN";

  return `
    <section class="section">

      <div class="section-head">
        <h2>Albums (${albums.length})</h2>

        ${
          admin
            ? `
          <button class="btn btn-primary"
                  data-add-album="${creator.id}">
            + Create Album
          </button>
        `
            : ""
        }
      </div>

      <div class="album-grid">

        ${albums
          .map(
            (album) => `
          <article class="album-card">

            <div class="album-cover">

              ${
                album.coverUrl
                  ? `<img src="${escapeHtml(album.coverUrl)}"
                        loading="lazy"
                        alt="Album cover">`
                  : `<div class="album-cover-placeholder">
                     ◇
                   </div>`
              }

              ${album.locked ? `<span class="album-lock">🔒</span>` : ""}

            </div>

            <div class="album-info">

              <small>
                ${escapeHtml(album.accessType)}
                ${admin ? ` · ${escapeHtml(album.status)}` : ""}
              </small>

              <h3>${escapeHtml(album.title)}</h3>

              <p>${escapeHtml(album.description || "")}</p>

              <p>
                ${album.imageCount} Images ·
                ${album.videoCount} Videos
              </p>

              ${album.accessType === "PAID" ? `<strong>₹${album.priceMinor / 100}</strong>` : ""}

              <a class="btn btn-primary"
                 href="#creator?id=${creator.id}&tab=media&album=${album.id}">
                ${album.locked ? "View Locked Album" : "Open Album"}
              </a>

              ${
                admin
                  ? `
                <div class="album-admin-actions">

                  <button class="btn"
                          data-album-cover="${album.id}"
                          data-album-creator="${creator.id}">
                    Upload Cover
                  </button>

                  <button class="btn"
                          data-album-add-images="${album.id}"
                          data-album-creator="${creator.id}">
                    + Images
                  </button>

                  <button class="btn"
                          data-album-add-video="${album.id}"
                          data-album-creator="${creator.id}">
                    + Video
                  </button>

                  <button class="btn"
                          data-edit-album="${album.id}"
                          data-album-creator="${creator.id}">
                    Edit
                  </button>

                  <button class="btn"
                          data-delete-album="${album.id}"
                          data-album-creator="${creator.id}">
                    Delete
                  </button>

                </div>
              `
                  : ""
              }

            </div>

          </article>
        `,
          )
          .join("")}

      </div>

      ${
        !albums.length
          ? `<div class="media-empty">
             <h3>No albums available</h3>
           </div>`
          : ""
      }

    </section>
  `;
}

export function albumForm(state, creator, album = null) {
  const images = (state.adminImages || []).filter(
    (p) => p.creatorId === creator.id && p.status === "PUBLISHED" && ["FREE", "PREMIUM"].includes(p.visibility) && (!p.albumId || p.albumId === album?.id),
  );

  const videos = (state.videos || []).filter((v) => v.creatorId === creator.id && v.status === "published" && ["FREE", "PREMIUM"].includes(v.visibility) && (!v.albumId || v.albumId === album?.id));

  openModal(
    album ? "Edit Album" : "Create Album",

    `
      <form id="album-form"
            data-id="${album?.id || ""}"
            data-creator="${creator.id}"
            class="form-grid">

        <div class="field full">
          <label>Album Title</label>
          <input name="title"
                 required
                 minlength="2"
                 maxlength="150"
                 value="${escapeHtml(album?.title || "")}">
        </div>

        <div class="field full">
          <label>Description</label>
          <textarea name="description">${escapeHtml(album?.description || "")}</textarea>
        </div>

        <div class="field">
          <label>Access Type</label>

          <select name="accessType">
            ${["FREE", "PREMIUM", "PAID", "PRIVATE"]
              .map(
                (value) => `
                <option value="${value}"
                  ${album?.accessType === value ? "selected" : ""}>
                  ${value}
                </option>
              `,
              )
              .join("")}
          </select>
        </div>

        <div class="field">
          <label>Album Price (₹)</label>
          <input name="price"
                 type="number"
                 min="0"
                 step="0.01"
                 value="${(album?.priceMinor || 0) / 100}">
        </div>

        <div class="field full">
          <label>Status</label>
          <select name="status">
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED"
              ${album?.status === "PUBLISHED" ? "selected" : ""}>
              Published
            </option>
          </select>
        </div>

        <div class="field full">
          <label>Select Existing Images</label>

          ${
            images
              .map(
                (p) => `
            <label class="album-checkbox">
              <input type="checkbox"
                     name="imagePostIds"
                     value="${p.id}"
                     ${album?.imagePostIds?.includes(p.id) ? "checked" : ""}>
              ${escapeHtml(p.title)}
            </label>
          `,
              )
              .join("") || "<small>No published images available.</small>"
          }
        </div>

        <div class="field full">
          <label>Select Existing Videos</label>

          ${
            videos
              .map(
                (v) => `
            <label class="album-checkbox">
              <input type="checkbox"
                     name="videoIds"
                     value="${v.id}"
                     ${album?.videoIds?.includes(v.id) ? "checked" : ""}>
              ${escapeHtml(v.title)}
            </label>
          `,
              )
              .join("") || "<small>No published videos available.</small>"
          }
        </div>

        <small class="full">
          Save a draft album first to upload new images,
          videos and a cover directly.
        </small>

        <button type="submit" class="btn btn-primary">
          Save Album
        </button>

      </form>
    `,
  );
}
