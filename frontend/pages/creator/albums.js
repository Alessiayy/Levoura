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

              ${
                album.locked
                  ? `
    <div class="levoura-lock-layer">
      <span class="levoura-lock"></span>
    </div>
  `
                  : ""
              }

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
                    Cover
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
  openModal(
    album ? "Edit Album" : "Create Album",

    `
    <form id="album-form"
          class="album-editor"
          data-id="${album?.id || ""}"
          data-creator="${creator.id}">

      <section class="album-editor-section">

        <h3>Album Details</h3>

        <div class="album-fields">

          <div class="album-field">
            <label>Assign to Model *</label>

            <select name="creatorId"
                    required
                    ${album ? "disabled" : ""}>

              ${(state.creators || [])
                .filter((c) => c.active !== false)
                .map(
                  (c) => `
                  <option value="${escapeHtml(c.id)}"
                    ${c.id === creator.id ? "selected" : ""}>
                    ${escapeHtml(c.name)}
                  </option>
                `,
                )
                .join("")}

            </select>
          </div>

          <div class="album-field">
            <label>Album Title *</label>

            <input name="title"
                   required
                   minlength="2"
                   maxlength="150"
                   placeholder="Enter album title"
                   value="${escapeHtml(album?.title || "")}">
          </div>

        </div>

        <div class="album-field">
          <label>Description</label>

          <textarea name="description"
                    maxlength="2000"
                    rows="3"
                    placeholder="Write a short description...">${escapeHtml(album?.description || "")}</textarea>
        </div>

      </section>

      <section class="album-editor-section">

        <h3>Cover Image</h3>

        <label class="album-upload-box">

          <input type="file"
                 name="cover"
                 id="album-cover-input"
                 accept="image/jpeg,image/png,image/webp">

          <img id="album-cover-preview"
               src="${escapeHtml(album?.coverUrl || "")}"
               ${album?.coverUrl ? "" : "hidden"}
               alt="Album cover preview">

          <div class="album-upload-content">

            <span class="album-upload-icon">＋</span>

            <strong>
              ${album?.coverUrl ? "Change Cover Image" : "Choose Cover Image"}
            </strong>

            <small>
              JPG, PNG or WebP · Max 10 MB
            </small>

            <small id="album-cover-name"></small>

          </div>

        </label>

      </section>

      <section class="album-editor-section">

        <h3>Access & Pricing</h3>

        <div class="album-fields">

          <div class="album-field">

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

          <div class="album-field">

            <label>Album Price (₹)</label>

            <input name="price"
                   type="number"
                   min="0"
                   step="0.01"
                   value="${(album?.priceMinor || 0) / 100}">

          </div>

        </div>

        <div class="album-field">

          <label>Publishing Status</label>

          <select name="status">

            <option value="DRAFT"
              ${album?.status !== "PUBLISHED" ? "selected" : ""}>
              Draft
            </option>

            <option value="PUBLISHED"
              ${album?.status === "PUBLISHED" ? "selected" : ""}>
              Published
            </option>

          </select>

        </div>

      </section>

      <section class="album-editor-section">

        <div class="album-section-heading">
          <h3>Select Images</h3>
          <span id="album-image-count">0 selected</span>
        </div>

        <div class="album-media-options"
             id="album-image-options"></div>

      </section>

      <section class="album-editor-section">

        <div class="album-section-heading">
          <h3>Select Videos</h3>
          <span id="album-video-count">0 selected</span>
        </div>

        <div class="album-media-options"
             id="album-video-options"></div>

      </section>

      <div class="album-editor-footer">

        <small>
          Save an empty album as a draft to upload
          new photos and videos afterward.
        </small>

        <button type="button"
                class="btn album-cancel-btn"
                data-close>
          Cancel
        </button>

        <button type="submit"
                class="btn btn-primary">
          ${album ? "Save Changes" : "Create Album"}
        </button>

      </div>

    </form>
    `,
  );

  const form = document.querySelector("#album-form");

  if (!form) return;

  form.closest(".modal")?.classList.add("album-editor-modal");

  function updateCounts() {
    const images = form.querySelectorAll('input[name="imagePostIds"]:checked').length;

    const videos = form.querySelectorAll('input[name="videoIds"]:checked').length;

    form.querySelector("#album-image-count").textContent = `${images} selected`;

    form.querySelector("#album-video-count").textContent = `${videos} selected`;
  }

  function refreshMediaOptions(selectedImages = [], selectedVideos = []) {
    const creatorId = form.elements.creatorId.value;

    form.dataset.creator = creatorId;

    const images = (state.adminImages || []).filter(
      (p) => p.creatorId === creatorId && p.status === "PUBLISHED" && ["FREE", "PREMIUM"].includes(p.visibility) && (!p.albumId || p.albumId === album?.id),
    );

    const videos = (state.videos || []).filter((v) => v.creatorId === creatorId && v.status === "published" && ["FREE", "PREMIUM"].includes(v.visibility) && (!v.albumId || v.albumId === album?.id));

    form.querySelector("#album-image-options").innerHTML =
      images
        .map(
          (p) => `

        <label class="album-media-item">

          <input type="checkbox"
                 name="imagePostIds"
                 value="${escapeHtml(p.id)}"
                 ${selectedImages.includes(p.id) ? "checked" : ""}>

          ${
            p.images?.[0]?.url
              ? `<img src="${escapeHtml(p.images[0].url)}"
                    loading="lazy"
                    alt="">`
              : `<span class="album-media-placeholder">IMG</span>`
          }

          <div class="album-media-info">

            <strong>${escapeHtml(p.title)}</strong>

            <small>
              ${p.images?.length || 0} Photos ·
              ${escapeHtml(p.visibility)}
            </small>

          </div>

        </label>

      `,
        )
        .join("") ||
      `<div class="album-empty-state">
        No available images for this model.
      </div>`;

    form.querySelector("#album-video-options").innerHTML =
      videos
        .map(
          (v) => `

        <label class="album-media-item">

          <input type="checkbox"
                 name="videoIds"
                 value="${escapeHtml(v.id)}"
                 ${selectedVideos.includes(v.id) ? "checked" : ""}>

          ${
            v.thumbnail
              ? `<img src="${escapeHtml(v.thumbnail)}"
                    loading="lazy"
                    alt="">`
              : `<span class="album-media-placeholder">▶</span>`
          }

          <div class="album-media-info">

            <strong>${escapeHtml(v.title)}</strong>

            <small>
              ${escapeHtml(v.sourceType || "VIDEO")} ·
              ${escapeHtml(v.visibility)}
            </small>

          </div>

        </label>

      `,
        )
        .join("") ||
      `<div class="album-empty-state">
        No available videos for this model.
      </div>`;

    updateCounts();
  }

  function updatePricing() {
    const paid = form.elements.accessType.value === "PAID";

    form.elements.price.disabled = !paid;
    form.elements.price.required = paid;
    form.elements.price.min = paid ? "0.01" : "0";

    if (!paid) {
      form.elements.price.value = 0;
    }
  }

  form.elements.creatorId.addEventListener("change", () => refreshMediaOptions());

  form.elements.accessType.addEventListener("change", updatePricing);

  form.addEventListener("change", updateCounts);

  form.elements.cover.addEventListener("change", () => {
    const file = form.elements.cover.files[0];

    const preview = form.querySelector("#album-cover-preview");

    const fileName = form.querySelector("#album-cover-name");

    if (!file || file.size > 10 * 1024 * 1024) {
      form.elements.cover.value = "";

      fileName.textContent = file ? "Maximum image size is 10 MB." : "";

      preview.src = album?.coverUrl || "";
      preview.hidden = !album?.coverUrl;

      return;
    }

    fileName.textContent = file.name;

    const reader = new FileReader();

    reader.onload = () => {
      if (form.elements.cover.files[0] !== file) return;
      preview.src = reader.result;
      preview.hidden = false;
    };

    reader.readAsDataURL(file);
  });

  refreshMediaOptions(album?.imagePostIds || [], album?.videoIds || []);

  updatePricing();
}
