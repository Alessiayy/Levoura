import { compact, accessLabel } from "../../js/utils/formatters.js";
import { escapeHtml } from "../../js/utils/helpers.js";
import { renderHomepageSettings } from "./homepage.js";

export function renderStudio(state, params) {
  if (!state.user?.id || state.user.role !== "ADMIN" || state.offline) {
    return `
    <section class="panel">

      <h2>Access Denied</h2>

      <p>
        This section is available to administrators only.
      </p>

      <a href="#home" class="btn btn-primary">
        Back to Homepage
      </a>

    </section>
  `;
  }

  const view = params.view || "overview";
  return `<div class="page-head"><div class="eyebrow">Leader Studio</div><h1 class="page-title">Good morning, Leader ✦</h1></div><div class="admin-tabs">${[
    ["overview", "Overview"],
    ["homepage", "Homepage"],
    ["analytics", "Analytics"],
    ["videos", "Content"],
    ["creators", "Creators"],
    ["categories", "Categories"],
    ["memberships", "Memberships"],
  ]
    .map((x) => `<a class="${view === x[0] ? "active" : ""}" href="#admin?view=${x[0]}">${x[1]}</a>`)
    .join("")}</div>
    ${view === "homepage" ? renderHomepageSettings(state) : studioView(state, view, params)}`;
}
function chart(state, range = "7") {
  return `<div class="panel"><div class="section-head"><h2>Audience pulse</h2><select id="analytics-range" class="soft-input"><option value="7">7 days</option><option value="30" ${range === "30" ? "selected" : ""}>30 days</option><option value="90" ${range === "90" ? "selected" : ""}>90 days</option><option value="all" ${range === "all" ? "selected" : ""}>All time</option></select></div><div class="chart">${(state.analytics[range] || state.analytics[7]).map((h, i) => `<i class="bar" style="height:${h}%"><span>${i + 1}</span></i>`).join("")}</div></div>`;
}
function studioView(state, view, params) {
  if (view === "homepage") {
    return renderHomepageSettings(state);
  }
  if (view === "videos") return videos(state);
  if (view === "creators") return creators(state);
  if (view === "categories") return categories(state);
  if (view === "memberships") return memberships(state);
  if (view === "analytics")
    return `<div class="stats">${[
      ["Total views", compact(state.videos.reduce((a, v) => a + v.views, 0))],
      ["Subscribers", "8.4K"],
      ["Growth", "+18.2%"],
      ["Revenue", "$48.2K"],
    ]
      .map((x) => `<div class="stat"><small>${x[0]}</small><strong>${x[1]}</strong></div>`)
      .join("")}</div><section class="section">${chart(state, params.range || "7")}</section>`;
  return `<div class="stats">${[
    ["Creators", state.creators.length],
    ["Published", state.videos.filter((v) => v.status === "published").length],
    ["Members", 8429 + state.user.subscriptions.length],
    ["Revenue", "$48,260"],
  ]
    .map((x) => `<div class="stat"><small>${x[0]}</small><strong>${x[1]}</strong></div>`)
    .join(
      "",
    )}</div><section class="section admin-grid">${chart(state)}<div class="panel"><h2>Quick create</h2><div class="actions"><button class="btn btn-primary" data-add-video>＋ Add video</button><button class="btn" data-add-creator>＋ Creator</button><button class="btn" data-add-category>＋ Category</button></div></div></section>`;
}
export function videoRows(state, items = state.videos) {
  return items
    .map(
      (v) =>
        `<tr><td><div class="table-avatar"><img src="${v.thumbnail}"><strong>${v.title}</strong></div></td><td>${state.creators.find((c) => c.id === v.creatorId)?.name || "Unknown"}</td><td>${accessLabel(v.accessLevel)}</td><td><span class="status ${v.status}">${v.status}</span></td><td><div class="row-actions"><button data-edit-video="${v.id}">Edit</button><button data-toggle-video="${v.id}">${v.status === "published" ? "Unpublish" : "Publish"}</button><button class="danger-text" data-delete-video="${v.id}">Delete</button></div></td></tr>`,
    )
    .join("");
}

const videos = (state) => `
<section class="panel">

  <div class="section-head">

    <h2>Content Library</h2>

    <div class="actions">

      <button class="btn btn-primary"
              data-add-image>
        ＋ Add Images
      </button>

      <button class="btn btn-primary"
              data-add-video>
        ＋ Add Video
      </button>

    </div>

  </div>

  <div class="inline-tools">

    <input id="admin-video-search"
           class="soft-input"
           placeholder="Search videos">

    <select id="admin-video-status"
            class="soft-input">

      <option>All</option>
      <option>Published</option>
      <option>Draft</option>

    </select>

  </div>

  <h3>Videos (${state.videos.length})</h3>

  <div class="table-wrap">

    <table>
      <tbody id="video-table">

        ${videoRows(state)}

      </tbody>
    </table>

  </div>

</section>

<section class="panel section">

  <div class="section-head">

    <h2>
      Image Posts (${(state.adminImages || []).length})
    </h2>

  </div>

  ${
    !(state.adminImages || []).length
      ? "<p>No image posts available.</p>"
      : `
        <div class="table-wrap">

          <table>

            <thead>
              <tr>
                <th>Content</th>
                <th>Model</th>
                <th>Images</th>
                <th>Visibility</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>

              ${state.adminImages
                .map((post) => {
                  const creator = (state.adminCreators || []).find((c) => c.id === post.creatorId);

                  return `
                  <tr>

                    <td>
                      <div class="table-avatar">

                        ${
                          post.images[0]
                            ? `
                          <img
                            src="${escapeHtml(post.images[0].url)}"
                            loading="lazy"
                            alt="">
                        `
                            : ""
                        }

                        <strong>
                          ${escapeHtml(post.title)}
                        </strong>

                      </div>
                    </td>

                    <td>
                      ${escapeHtml(creator?.name || "Unknown")}
                    </td>

                    <td>${post.images.length}</td>

                    <td>${escapeHtml(post.visibility)}</td>

                    <td>${escapeHtml(post.status)}</td>

                    <td>
                      <div class="row-actions">

                        <button data-edit-image="${post.id}">
                          Edit
                        </button>

                        <button data-toggle-image="${post.id}">
                          ${post.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                        </button>

                        <button class="danger-text"
                                data-delete-image="${post.id}">
                          Delete
                        </button>

                      </div>
                    </td>

                  </tr>
                `;
                })
                .join("")}

            </tbody>

          </table>

        </div>
      `
  }

</section>
`;

const creators = (state) => `
<section class="panel">

  <div class="section-head">
    <h2>Creator collective</h2>

    <button class="btn btn-primary" data-add-creator>
      ＋ Create creator
    </button>
  </div>

  <div class="table-wrap">
    <table>

      <thead>
        <tr>
          <th>Creator</th>
          <th>Category</th>
          <th>Status</th>
          <th>Verification</th>
          <th>Actions</th>
        </tr>
      </thead>

      <tbody>

        ${(state.adminCreators || [])
          .map(
            (c) => `
          <tr>

            <td>
              <div class="table-avatar">
                ${c.avatar ? `<img src="${escapeHtml(c.avatar)}">` : ""}

                <div>
                  <strong>${escapeHtml(c.name)}</strong>
                  <div class="meta">
                    ${escapeHtml(c.username)}
                  </div>
                </div>
              </div>
            </td>

            <td>${escapeHtml(c.category)}</td>

            <td>${c.active ? "Active" : "Inactive"}</td>

            <td>${c.verified ? "✓ Verified" : "Not Verified"}</td>

            <td>
              <div class="row-actions">

                <button data-edit-creator="${c.id}">
                  Edit
                </button>

                <button class="danger-text"
        data-delete-creator="${c.id}">
  Delete
</button>

                ${
                  c.active
                    ? `
                  <button data-open-creator="${c.id}">
                    View
                  </button>
                `
                    : ""
                }

              </div>
            </td>

          </tr>
        `,
          )
          .join("")}

      </tbody>

    </table>
  </div>

</section>
`;

const categories = (state) => {
  const items = state.adminCategories || [];

  const safe = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[char],
    );

  return `
    <section class="panel">

      <div class="section-head">
        <h2>Categories (${items.length})</h2>
        <button class="btn btn-primary" data-add-category>
          ＋ Create category
        </button>
      </div>

      ${
        items.length === 0
          ? "<p>No categories available.</p>"
          : items
              .map(
                (c) => `
          <div class="setting">

            <div>
              <strong>${safe(c.name)}</strong>

              <div class="meta">
                Slug: ${safe(c.slug)}
              </div>

              <div class="meta">
                ${safe(c.description)}
              </div>

              <div style="margin-top:8px;
                color:${c.active ? "#22c55e" : "#ef4444"}">
                ${c.active ? "● Active" : "● Inactive"}
              </div>
            </div>

            <div class="row-actions">
              <button data-edit-category="${safe(c.id)}">
                Edit
              </button>

              <button class="danger-text"
                data-delete-category="${safe(c.id)}">
                Delete
              </button>
            </div>

          </div>
        `,
              )
              .join("")
      }

    </section>
  `;
};

const memberships = (state) =>
  `<section class="panel"><h2>Creator memberships</h2>${state.creators.map((c) => `<div class="setting"><div><strong>${c.name}</strong><div class="meta">${c.tiers.map((t) => `${t.name} · $${t.price}`).join(" / ")}</div></div><button class="btn" data-manage-tiers="${c.id}">Manage tiers</button></div>`).join("")}</section>`;
