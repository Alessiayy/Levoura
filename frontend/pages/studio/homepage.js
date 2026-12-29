import { escapeHtml } from "../../js/utils/helpers.js";

export function renderHomepageSettings(state) {
  if (state.user.role !== "ADMIN") {
    return `<div class="panel">Access denied.</div>`;
  }

  if (state.homeHeroLoaded !== true) {
    return `
      <section class="panel">
        Unable to load homepage settings.
        Refresh the page and try again.
      </section>
    `;
  }

  const hero = state.homeHero || {};

  const creators = state.creators.filter((c) => c.active !== false);

  return `
    <section class="panel homepage-settings">

      <div class="section-head">
        <h2>Hero Section</h2>

        <a href="#home" class="btn">
          View Homepage
        </a>
      </div>

      <form id="homepage-hero-form"
            class="form-grid">

        <div class="field full">

          <label>Featured Model *</label>

          <select name="creatorId" required>

            <option value="">Select model</option>

            ${creators
              .map(
                (c) => `
                <option value="${escapeHtml(c.id)}"
                  ${hero.creatorId === c.id ? "selected" : ""}>
                  ${escapeHtml(c.name)}
                </option>
              `,
              )
              .join("")}

          </select>

        </div>

        <div class="field full">

          <label>Hero Banner</label>

          ${
            hero.imageUrl
              ? `
                <img
                  class="homepage-banner-preview"
                  src="${escapeHtml(hero.imageUrl)}"
                  alt="Current hero banner">
              `
              : ""
          }

          <label class="upload-zone homepage-upload">

            <input
              type="file"
              name="image"
              accept="image/jpeg,image/png,image/webp"
              ${hero.imageUrl ? "" : "required"}>

            <span class="upload-icon">✦</span>

            <strong>
              ${hero.imageUrl ? "Replace Banner" : "Upload Banner"}
            </strong>

            <small>
              JPG · PNG · WebP · Maximum 10 MB
            </small>

          </label>

          <small>
            Recommended size: 1920 × 720 px
          </small>

        </div>

        <div class="field full">

          <label>Hero Heading *</label>

          <input
            name="title"
            maxlength="120"
            required
            value="${escapeHtml(hero.title || "Something beautiful, every day.")}">

        </div>

        <div class="field full">

          <label>Hero Description</label>

          <textarea
            name="description"
            maxlength="500"
            rows="4">${escapeHtml(hero.description || "Discover exclusive photos, videos and collections.")}</textarea>

        </div>

        <div class="field full">

          <button
            type="submit"
            class="btn btn-primary">

            Save Homepage

          </button>

        </div>

      </form>

    </section>
  `;
}
