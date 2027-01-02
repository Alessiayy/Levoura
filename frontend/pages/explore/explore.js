import { context } from "../shared.js";

import { getHomeContent, homeAlbumCard, homeImageCard } from "../home/homeSections.js";

import { escapeHtml } from "../../js/utils/helpers.js";
import { go } from "../../js/router.js";

const esc = (value) => escapeHtml(String(value ?? ""));

export function renderExplore(state, params = {}) {
  const c = context(state);

  const { creators, creatorMap, albums, images, videos } = getHomeContent(state);

  const types = [
    ["all", "All Content"],
    ["images", "Images"],
    ["videos", "Videos"],
    ["albums", "Albums"],
    ["creators", "Creators"],
  ];

  const type = types.some(([value]) => value === params.type) ? params.type : "all";

  const category = params.category || "All";

  const access = params.access || "All";

  const sort = ["latest", "popular", "az"].includes(params.sort) ? params.sort : "latest";

  const query = String(params.q || "").trim();

  const searchText = query.toLowerCase();

  const categories = (state.categories || []).filter((item) => item.active !== false);

  const categoryMap = new Map(categories.map((item) => [String(item.id), item.name]));

  function url(changes = {}) {
    const values = {
      type,
      category,
      access,
      sort,
      q: query,
      ...changes,
    };

    return "#explore?" + new URLSearchParams(values).toString();
  }

  function matchesSearch(...values) {
    return (
      !searchText ||
      values.some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(searchText),
      )
    );
  }

  function matchesCategory(value) {
    return category === "All" || value === category;
  }

  function matchesAccess(value) {
    return access === "All" || value === access;
  }

  function sortItems(items, getName, isVideo = false) {
    const result = [...items];

    if (sort === "az") {
      result.sort((a, b) => String(getName(a) || "").localeCompare(String(getName(b) || "")));
    }

    if (sort === "popular" && isVideo) {
      result.sort((a, b) => Number(b.views || 0) - Number(a.views || 0));
    }

    return result;
  }

  const visibleCreators = sortItems(
    creators.filter((creator) => matchesCategory(creator.category) && matchesSearch(creator.name, creator.username, creator.bio)),
    (creator) => creator.name,
  );

  const visibleAlbums = sortItems(
    albums.filter((album) => matchesCategory(album.creator.category) && matchesAccess(album.accessType) && matchesSearch(album.title, album.description, album.creator.name)),
    (album) => album.title,
  );

  const visibleImages = sortItems(
    images.filter(
      (post) =>
        matchesCategory(categoryMap.get(String(post.categoryId)) || post.creator.category) &&
        matchesAccess(post.albumAccessType || post.visibility) &&
        matchesSearch(post.title, post.description, post.creator.name),
    ),
    (post) => post.title,
  );

  const visibleVideos = sortItems(
    videos.filter((video) => {
      const creator = creatorMap.get(video.creatorId);

      return matchesCategory(video.category || creator?.category) && matchesAccess(video.albumAccessType || video.visibility) && matchesSearch(video.title, video.description, creator?.name);
    }),
    (video) => video.title,
    true,
  );

  const sections = [
    {
      type: "albums",
      title: "Albums",
      items: visibleAlbums,
      grid: "home-content-grid",
      card: homeAlbumCard,
    },

    {
      type: "images",
      title: "Images",
      items: visibleImages,
      grid: "home-content-grid",
      card: homeImageCard,
    },

    {
      type: "videos",
      title: "Videos",
      items: visibleVideos,
      grid: "video-grid",
      card: (video) => c.card(video),
    },

    {
      type: "creators",
      title: "Creators",
      items: visibleCreators,
      grid: "creator-grid",
      card: c.creatorCard,
    },
  ].filter((section) => {
    if (type !== "all") {
      return section.type === type;
    }

    if (section.type === "creators" && access !== "All") {
      return false;
    }

    return true;
  });

  const resultCount = sections.reduce((total, section) => total + section.items.length, 0);

  if (state.offline) {
    return `
      <div class="explore-empty">
        <h2>Unable to load content</h2>
        <p>Please refresh and try again.</p>
      </div>
    `;
  }

  return `
    <div class="explore-page">

      <header class="explore-heading">
        <h1>Explore</h1>
        <p>
          Discover creators, photos, videos
          and exclusive collections.
        </p>
      </header>

      <form id="explore-filter-form"
            class="explore-filter-panel">

        <input type="hidden"
               name="type"
               value="${esc(type)}">

        <div class="explore-search-box">

          <span aria-hidden="true">⌕</span>

          <input
            name="q"
            value="${esc(query)}"
            placeholder="Search creators and media..."
            aria-label="Search content"
          >

          <button type="submit"
                  class="btn btn-primary">
            Search
          </button>

        </div>

        <nav class="explore-type-tabs"
             aria-label="Content types">

          ${types
            .map(
              ([value, label]) => `
                <a
                  href="${esc(
                    url({
                      type: value,
                      ...(value === "creators" ? { access: "All" } : {}),
                    }),
                  )}"
                  class="explore-type-tab
                    ${type === value ? "active" : ""}"
                  ${type === value ? 'aria-current="page"' : ""}>

                  ${label}

                </a>
              `,
            )
            .join("")}

        </nav>

        <div class="explore-filter-row">

          <select name="category"
                  aria-label="Filter category">

            <option value="All">
              All Categories
            </option>

            ${categories
              .map(
                (item) => `
                  <option
                    value="${esc(item.name)}"
                    ${category === item.name ? "selected" : ""}>

                    ${esc(item.name)}

                  </option>
                `,
              )
              .join("")}

          </select>

          <select name="access"
                  aria-label="Filter access"
                  ${type === "creators" ? "disabled" : ""}>

            <option value="All">All Access</option>

            ${["FREE", "PREMIUM", "PAID"]
              .map(
                (value) => `
                  <option
                    value="${value}"
                    ${access === value ? "selected" : ""}>

                    ${value === "FREE" ? "Free" : value === "PREMIUM" ? "Premium" : "Paid"}

                  </option>
                `,
              )
              .join("")}

          </select>

          <select name="sort"
                  aria-label="Sort results">

            ${[
              ["latest", "Latest"],
              ["popular", "Popular Videos"],
              ["az", "Name A–Z"],
            ]
              .map(
                ([value, label]) => `
                  <option value="${value}"
                    ${sort === value ? "selected" : ""}>

                    ${label}

                  </option>
                `,
              )
              .join("")}

          </select>

        </div>

      </form>

      <div class="explore-results-bar">

        <span>
          ${resultCount}
          ${resultCount === 1 ? "result" : "results"}
        </span>

        ${
          category !== "All" || access !== "All" || query || sort !== "latest"
            ? `<a href="${esc(
                url({
                  category: "All",
                  access: "All",
                  q: "",
                  sort: "latest",
                }),
              )}">
                 Clear filters
               </a>`
            : ""
        }

      </div>

      ${
        resultCount
          ? sections
              .filter((section) => section.items.length)
              .map(
                (section) => `
                <section class="explore-section">

                  <div class="explore-section-heading">

                    <h2>${section.title}</h2>

                    ${
                      type === "all"
                        ? `<a href="${esc(
                            url({
                              type: section.type,
                              ...(section.type === "creators" ? { access: "All" } : {}),
                            }),
                          )}">

                            View all →

                          </a>`
                        : ""
                    }

                  </div>

                  <div class="${section.grid}">

                    ${section.items
                      .slice(0, type === "all" ? 6 : section.items.length)
                      .map((item) => section.card(item))
                      .join("")}

                  </div>

                </section>
              `,
              )
              .join("")
          : `
            <div class="explore-empty">

              <span>◇</span>

              <h2>No results found</h2>

              <p>
                Try another search or remove filters.
              </p>

              <a class="btn btn-primary"
                 href="#explore">

                Explore all content

              </a>

            </div>
          `
      }

    </div>
  `;
}

function submitExploreFilters(form) {
  const data = Object.fromEntries(new FormData(form));

  go("explore", {
    type: data.type || "all",
    category: data.category || "All",
    access: data.access || "All",
    sort: data.sort || "latest",
    q: String(data.q || "").trim(),
  });
}

document.addEventListener(
  "submit",
  (event) => {
    const form = event.target;

    if (form.id !== "explore-filter-form") {
      return;
    }

    event.preventDefault();
    event.stopImmediatePropagation();

    submitExploreFilters(form);
  },
  true,
);

document.addEventListener("change", (event) => {
  if (!event.target.matches("#explore-filter-form select")) {
    return;
  }

  submitExploreFilters(event.target.closest("form"));
});
