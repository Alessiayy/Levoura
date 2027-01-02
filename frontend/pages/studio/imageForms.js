import { openModal } from "../../components/modal/modal.js";
import { escapeHtml } from "../../js/utils/helpers.js";

export function imageForm(state, post = null) {
  const creators = (state.adminCreators || []).filter((c) => c.active);

  const categories = state.categories || [];

  openModal(
    post ? "Edit image post" : "Add images",

    `
    <form id="image-post-form"
          data-id="${post?.id || ""}"
          class="form-grid">

      <div class="field full">
        <label>Assign to Model *</label>

        <select name="creatorId" required
  ${post?.albumId ? "disabled" : ""}>

          <option value="">Select model</option>

          ${creators
            .map(
              (c) => `
            <option
              value="${escapeHtml(c.id)}"
              ${post?.creatorId === c.id ? "selected" : ""}>
              ${escapeHtml(c.name)}
              (${escapeHtml(c.username)})
            </option>
          `,
            )
            .join("")}

        </select>
      </div>

      <div class="field full">
        <label>Title *</label>

        <input name="title"
               required
               minlength="2"
               maxlength="150"
               value="${escapeHtml(post?.title || "")}"
               placeholder="Enter content title">
      </div>

      <div class="field">
        <label>Category *</label>

        <select name="categoryId" required>

          <option value="">Select category</option>

          ${categories
            .map(
              (c) => `
            <option value="${escapeHtml(c.id)}"
              ${post?.categoryId === c.id ? "selected" : ""}>
              ${escapeHtml(c.name)}
            </option>
          `,
            )
            .join("")}

        </select>
      </div>

      <div class="field">
        <label>Visibility</label>

        <select name="visibility"
  ${post?.albumId ? "disabled" : ""}>

          ${["FREE", "PREMIUM", "PRIVATE", "UNLISTED"]
            .map(
              (value) => `
              <option value="${value}"
                ${post?.visibility === value ? "selected" : ""}>
                ${value}
              </option>
            `,
            )
            .join("")}

        </select>

        ${
          post?.albumId
            ? `
    <small class="album-edit-notice">
      Access is managed by the assigned album.
      Current access: ${escapeHtml(post.albumAccessType || "Restricted")}
    </small>
  `
            : ""
        }
      </div>

      <div class="field full">
        <label>Description</label>

        <textarea name="description"
                  maxlength="2000"
                  rows="4">${escapeHtml(post?.description || "")}</textarea>
      </div>

      ${
        post
          ? `
        <div class="field full">

          <label>Existing Images</label>

          <div class="image-preview-grid">

            ${post.images
              .map(
                (image) => `
              <img src="${escapeHtml(image.url)}"
                   loading="lazy"
                   alt="Gallery image">
            `,
              )
              .join("")}

          </div>
        </div>
      `
          : `
        <div class="field full">

          <label class="upload-zone">

            <input name="images"
                   type="file"
                   multiple
                   required
                   accept="image/jpeg,image/png,image/webp">

            <span class="upload-icon">✦</span>

            <strong>Select Multiple Images</strong>

            <small>
              JPG · PNG · WebP
            </small>

            <small>
              Maximum 10 MB each · Up to 20 images
            </small>

          </label>

          <div id="image-file-list"></div>

        </div>
      `
      }

      <div class="field">
        <label>Status</label>

        <select name="status"
  ${post?.albumId ? "disabled" : ""}>

          <option value="DRAFT"
            ${post?.status === "DRAFT" ? "selected" : ""}>
            Draft
          </option>

          <option value="PUBLISHED"
            ${post?.status === "PUBLISHED" ? "selected" : ""}>
            Published
          </option>

        </select>
      </div>

      <button type="submit"
              class="btn btn-primary">

        ${post ? "Save Changes" : "Create Image Post"}

      </button>

    </form>
    `,
  );
}
