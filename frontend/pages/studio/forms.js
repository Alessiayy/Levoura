import { openModal } from "../../components/modal/modal.js";
import { escapeHtml } from "../../js/utils/helpers.js";
import { store } from "../../js/state.js";
import { platforms, socialIcon, socialsFor } from "../../js/data/socials.js";
const socialField = (key, value = "") =>
  `<div class="social-field field full" data-social-field="${key}"><div class="social-field-head"><label>${platforms[key].label}</label><button type="button" data-remove-social="${key}" aria-label="Remove ${platforms[key].label}">Remove</button></div><div class="social-input-wrap">${socialIcon(key)}<input name="social_${key}" type="url" placeholder="Add ${platforms[key].label} link" value="${escapeHtml(value)}"></div></div>`;
const socialEditor = (creator) => {
  const current = creator ? socialsFor(creator) : {};
  return `<fieldset class="social-editor field full"><legend>Social links <small>Optional</small></legend><div class="social-add-actions">${Object.entries(platforms)
    .map(
      ([key, item]) => `<button type="button" class="social-add ${current[key] ? "is-added" : ""}" data-add-social="${key}">${socialIcon(key)} ${current[key] ? "Added" : "＋ " + item.label}</button>`,
    )
    .join("")}</div><div class="social-fields">${Object.keys(platforms)
    .filter((key) => current[key])
    .map((key) => socialField(key, current[key]))
    .join("")}</div></fieldset>`;
};

export function videoForm(state, video) {
  const source = video?.sourceType || "CLOUD_UPLOAD";

  const creators = (state.adminCreators || []).filter((c) => c.active || c.id === video?.creatorId);

  openModal(
    video ? "Edit video" : "Add a video",

    `
    <form id="video-form"
          data-id="${video?.id || ""}"
          class="form-grid">

      <div class="field full">
        <label>Assign to Model *</label>

        <select name="creatorId" required>

          <option value="">Select model</option>

          ${creators
            .map(
              (c) => `
            <option value="${escapeHtml(c.id)}"
              ${video?.creatorId === c.id ? "selected" : ""}>

              ${escapeHtml(c.name)}
              (${escapeHtml(c.username || "")})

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
               value="${escapeHtml(video?.title || "")}"
               placeholder="Enter video title">
      </div>

      <div class="field">
        <label>Category *</label>

        <select name="categoryId" required>

          <option value="">Select category</option>

          ${state.categories
            .map(
              (c) => `
            <option value="${escapeHtml(c.id)}"
              ${video?.categoryId === c.id ? "selected" : ""}>
              ${escapeHtml(c.name)}
            </option>
          `,
            )
            .join("")}

        </select>
      </div>

      <div class="field">
        <label>Visibility</label>

        <select name="visibility">

          <option value="FREE"
            ${video?.visibility === "FREE" ? "selected" : ""}>
            Free
          </option>

          <option value="PREMIUM"
            ${video?.visibility === "PREMIUM" ? "selected" : ""}>
            Premium
          </option>

          <option value="UNLISTED"
            ${video?.visibility === "UNLISTED" ? "selected" : ""}>
            Unlisted
          </option>

          <option value="PRIVATE"
            ${video?.visibility === "PRIVATE" ? "selected" : ""}>
            Private
          </option>

        </select>
      </div>

      <div class="field full">
        <label>Video Source</label>

        <select name="sourceType" id="video-source">

          <option value="CLOUD_UPLOAD"
            ${source === "CLOUD_UPLOAD" ? "selected" : ""}>
            Cloud Upload
          </option>

          <option value="STREAMTAPE"
            ${source === "STREAMTAPE" ? "selected" : ""}>
            Streamtape
          </option>

          <option value="EXTERNAL_URL"
            ${source === "EXTERNAL_URL" ? "selected" : ""}>
            External Video URL
          </option>

        </select>
      </div>

      <div class="field full">
        <label>Description</label>

        <textarea name="description"
                  rows="4"
                  placeholder="Enter video description">${escapeHtml(video?.description || "")}</textarea>
      </div>

      <div class="field full"
           data-source-panel="CLOUD_UPLOAD">

        <label class="upload-zone">

          <input name="videoFile"
                 type="file"
                 accept="video/mp4,video/webm,video/quicktime"
                 ${video ? "" : "data-required-for-source"}>

          <span class="upload-icon">✦</span>

          <strong>Select Video</strong>

          <small>MP4 · WEBM · MOV</small>

          <small>File size must be less than 80 MB</small>

        </label>

        <progress id="upload-progress"
                  max="100"
                  value="0"
                  hidden>
        </progress>

      </div>

      <div class="field full"
           data-source-panel="STREAMTAPE">

        <label>Streamtape URL</label>

        <input name="streamtapeUrl"
               type="url"
               value="${escapeHtml(video?.sourceType === "STREAMTAPE" ? video.externalUrl : "")}"
               placeholder="https://streamtape.com/v/VIDEO_ID">

        <small>
          Only official streamtape.com /v/ and /e/ links are accepted.
        </small>

        <div id="streamtape-preview"
             class="embed-preview"
             hidden>
        </div>

      </div>

      <div class="field full"
           data-source-panel="EXTERNAL_URL">

        <label>Authorized MP4/HLS URL</label>

        <input name="externalUrl"
               type="url"
               value="${escapeHtml(video?.sourceType === "EXTERNAL_URL" ? video.externalUrl : "")}"
               placeholder="https://media.example.com/video.mp4">

        <small>
          The host must be configured in EXTERNAL_VIDEO_HOSTS.
        </small>

      </div>

      <div class="field">
        <label>Status</label>

        <select name="status">

          <option value="DRAFT"
            ${video?.status === "draft" ? "selected" : ""}>
            Draft
          </option>

          <option value="PUBLISHED"
            ${video?.status === "published" ? "selected" : ""}>
            Published
          </option>

        </select>
      </div>

      <button type="submit" class="btn btn-primary">
        ${video ? "Save Video" : "Create Video"}
      </button>

    </form>
    `,
  );

  queueMicrotask(() => document.querySelector("#video-source")?.dispatchEvent(new Event("change", { bubbles: true })));
}

export function creatorForm(state, creator) {
  openModal(
    creator ? "Edit creator" : "Create creator",
    `
    <form id="creator-form"
          data-id="${creator?.id || ""}"
          class="form-grid">

      <div class="field full">
        <label>Profile Picture</label>

        ${
          creator?.avatar
            ? `
          <img src="${escapeHtml(creator.avatar)}"
               style="width:90px;height:90px;border-radius:50%;object-fit:cover">
        `
            : ""
        }

        <input type="file"
               name="avatarFile"
               accept="image/jpeg,image/png,image/webp">

        <small>JPG, PNG, WebP · Maximum 5 MB</small>
      </div>

      <div class="field full">
        <label>Cover Image</label>

        ${
          creator?.cover
            ? `
          <img src="${escapeHtml(creator.cover)}"
               style="width:100%;height:120px;object-fit:cover">
        `
            : ""
        }

        <input type="file"
               name="coverFile"
               accept="image/jpeg,image/png,image/webp">

        <small>Recommended 1500 × 500 px</small>
      </div>

      <div class="field">
        <label>Display Name *</label>
        <input name="name"
               required
               maxlength="80"
               value="${escapeHtml(creator?.name || "")}"
               placeholder="Creator name">
      </div>

      <div class="field">
        <label>Username *</label>
        <input name="username"
               required
               maxlength="31"
               value="${escapeHtml(creator?.username || "")}"
               placeholder="@username">
      </div>

      <div class="field full">
        <label>Category *</label>

        <select name="category" required>
          <option value="">Select category</option>

          ${creator?.category && !state.categories.some((c) => c.name === creator.category) ? `<option selected>${escapeHtml(creator.category)}</option>` : ""}

          ${state.categories
            .map(
              (c) => `
            <option value="${escapeHtml(c.name)}"
              ${creator?.category === c.name ? "selected" : ""}>
              ${escapeHtml(c.name)}
            </option>
          `,
            )
            .join("")}
        </select>
      </div>

      <div class="field full">
        <label>Creator Bio</label>

        <textarea name="bio"
                  maxlength="1000"
                  rows="4"
                  placeholder="About the creator...">${escapeHtml(creator?.bio || "")}</textarea>
      </div>

      <div class="field">
        <label>Status</label>

        <select name="active">
          <option value="true"
            ${creator?.active !== false ? "selected" : ""}>
            Active
          </option>

          <option value="false"
            ${creator?.active === false ? "selected" : ""}>
            Inactive
          </option>
        </select>
      </div>

      <div class="field">
        <label>Verification</label>

        <select name="verified">

          <option value="false"
            ${!creator?.verified ? "selected" : ""}>
            Not Verified
          </option>

          <option value="true"
            ${creator?.verified ? "selected" : ""}>
            Verified
          </option>

        </select>
      </div>

      ${socialEditor(creator)}

      <button type="submit" class="btn btn-primary">
        Save Creator
      </button>

    </form>
    `,
  );
}

export function categoryForm(category) {
  openModal(
    category ? "Edit category" : "Create category",
    `
    <form id="category-form"
      data-id="${category?.id || category?._id || ""}"
      class="form-grid">

      <div class="field full">

  <label>Assign to Model *</label>

  <select name="creatorId" required>

    <option value="">Select model</option>

    ${(state.adminCreators || [])
      .filter((c) => c.active)
      .map(
        (c) => `
        <option value="${escapeHtml(c.id)}"
          ${video?.creatorId === c.id ? "selected" : ""}>

          ${escapeHtml(c.name)}

        </option>
      `,
      )
      .join("")}

  </select>

</div>

      <div class="field full">
        <label>Category Name *</label>
        <input name="name"
          required
          minlength="2"
          maxlength="60"
          placeholder="Enter category name"
          value="${escapeHtml(category?.name || "")}">
      </div>

      <div class="field full">
        <label>Slug</label>
        <input name="slug"
          maxlength="80"
          placeholder="Automatically generated"
          value="${escapeHtml(category?.slug || "")}">
        <small>Leave blank to generate automatically.</small>
      </div>

      <div class="field full">
        <label>Description</label>
        <textarea name="description"
          maxlength="500"
          rows="4"
          placeholder="Enter description"
        >${escapeHtml(category?.description || "")}</textarea>
      </div>

      <div class="field full">
        <label>Status</label>
        <select name="active">
          <option value="true"
            ${category?.active !== false ? "selected" : ""}>
            Active
          </option>
          <option value="false"
            ${category?.active === false ? "selected" : ""}>
            Inactive
          </option>
        </select>
      </div>

      <button type="submit" class="btn btn-primary">
        Save Category
      </button>

    </form>
    `,
  );
}

export function tierForm(creator) {
  openModal(
    `${creator.name} memberships`,
    `<form id="tier-form" data-id="${creator.id}">${creator.tiers.map((t) => `<div class="tier-edit-row"><input name="n_${t.id}" value="${escapeHtml(t.name)}"><input name="p_${t.id}" type="number" step=".01" value="${t.price}"><button type="button" data-delete-tier="${creator.id}|${t.id}">Remove</button></div>`).join("")}<button type="button" class="btn" data-add-tier="${creator.id}">＋ Add tier</button><button class="btn btn-primary">Save tiers</button></form>`,
  );
}
document.addEventListener("click", (event) => {
  const add = event.target.closest?.("[data-add-social]"),
    remove = event.target.closest?.("[data-remove-social]");
  if (add) {
    event.stopImmediatePropagation();
    const key = add.dataset.addSocial,
      editor = add.closest(".social-editor");
    if (!editor.querySelector(`[data-social-field="${key}"]`)) {
      editor.querySelector(".social-fields").insertAdjacentHTML("beforeend", socialField(key));
      add.classList.add("is-added");
      add.textContent = `✓ ${platforms[key].label}`;
      editor.querySelector(`[name="social_${key}"]`)?.focus();
    }
  }
  if (remove) {
    event.stopImmediatePropagation();
    const key = remove.dataset.removeSocial,
      editor = remove.closest(".social-editor");
    editor.querySelector(`[data-social-field="${key}"]`)?.remove();
    const addButton = editor.querySelector(`[data-add-social="${key}"]`);
    addButton.classList.remove("is-added");
    addButton.innerHTML = `${socialIcon(key)} ＋ ${platforms[key].label}`;
  }
});
document.addEventListener("submit", (event) => {
  const form = event.target;
  if (form.id !== "creator-form") return;
  const id = form.dataset.id,
    name = form.elements.name.value,
    socials = Object.fromEntries(
      Object.keys(platforms)
        .map((key) => [key, form.elements[`social_${key}`]?.value.trim() || ""])
        .filter(([, value]) => value),
    );
  queueMicrotask(() =>
    store.update((state) => {
      const creator = id ? state.creators.find((item) => item.id === id) : [...state.creators].reverse().find((item) => item.name === name);
      if (creator) creator.socials = socials;
    }),
  );
});
