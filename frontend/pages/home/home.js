import { context } from "../shared.js";

import { escapeHtml } from "../../js/utils/helpers.js";
import { renderHomepageHero } from "./homepageHero.js";

import { getHomeContent, homeSection, homeHero, homeAlbumCard, homeImageCard } from "./homeSections.js";

const esc = (value) => escapeHtml(String(value ?? ""));

export function renderHome(state) {
  const c = context(state);

  const { creators, creatorMap, albums, images, videos } = getHomeContent(state);

  const params = new URLSearchParams(window.location.hash.split("?")[1] || "");

  const requestedFilter = params.get("filter");

  const filter = ["all", "images", "videos", "albums"].includes(requestedFilter) ? requestedFilter : "all";

  const category = params.get("category") || "";

  const matchesCategory = (creator) => !category || creator?.category === category;

  const visibleCreators = creators.filter(matchesCategory);

  const visibleAlbums = albums.filter((album) => matchesCategory(album.creator));

  const visibleImages = images.filter((post) => matchesCategory(post.creator));

  const visibleVideos = videos.filter((video) => matchesCategory(creatorMap.get(video.creatorId)));

  const featuredCreator = visibleCreators.find((creator) => creator.verified) || visibleCreators[0] || creators[0];

  const categories = (state.categories || [])

    .filter((category) => category.active !== false)

    .filter((category) => creators.some((creator) => creator.category === category.name));

  const history = (state.user?.history || [])

    .map((item) => ({
      video: visibleVideos.find((video) => video.id === item.videoId),

      progress: item.progress,
    }))

    .filter((item) => item.video)

    .slice(0, 4);

  function filterUrl(value, selectedCategory = category) {
    const query = new URLSearchParams();

    query.set("filter", value);

    if (selectedCategory) {
      query.set("category", selectedCategory);
    }

    return `#home?${query.toString()}`;
  }

  const filters = [
    ["all", "All Content"],

    ["images", "Images"],

    ["videos", "Videos"],

    ["albums", "Albums"],
  ];

  const showImages = filter === "all" || filter === "images";

  const showVideos = filter === "all" || filter === "videos";

  const showAlbums = filter === "all" || filter === "albums";

  const hasContent = (showImages && visibleImages.length > 0) || (showVideos && visibleVideos.length > 0) || (showAlbums && visibleAlbums.length > 0);

  if (state.offline) {
    return `
      <div class="home-page">

        ${homeHero(null)}

        <div class="home-empty-state">

          <h3>Unable to load content</h3>

          <p>
            Please refresh the page and try again.
          </p>

        </div>

      </div>
    `;
  }

  return `

    <div class="home-page ${filter === "all" ? "home-feed" : ""}">

      ${renderHomepageHero(state)}

      <section class="home-discovery">

        <div class="home-discovery-heading">

          <div>

            <h2>Discover</h2>

            <p>
              Explore content from your favourite creators.
            </p>

          </div>

        </div>

        <div class="home-content-filters">

          ${filters
            .map(
              ([value, label]) => `

            <a href="${esc(filterUrl(value))}"

               class="home-filter
                 ${filter === value ? "active" : ""}">

              ${label}

            </a>

          `,
            )
            .join("")}

        </div>

        ${
          categories.length
            ? `

          <div class="home-category-filters">

            <a href="${esc(filterUrl(filter, ""))}"

               class="home-category
                 ${!category ? "active" : ""}">

              All Categories

            </a>

            ${categories
              .map(
                (item) => `

              <a href="${esc(filterUrl(filter, item.name))}"

                 class="home-category
                   ${category === item.name ? "active" : ""}">

                ${esc(item.name)}

              </a>

            `,
              )
              .join("")}

          </div>

        `
            : ""
        }

      </section>

      ${
        filter === "all" && history.length
          ? homeSection(
              "Continue Watching",

              "Pick up where you left off.",

              history.map((item) => c.card(item.video, item.progress)).join(""),

              "video-grid",
            )
          : ""
      }

      ${
        filter === "all" && visibleCreators.length
          ? homeSection(
              "Discover Creators",

              "Find your next favourite creator.",

              visibleCreators.slice(0, 8).map(c.creatorCard).join(""),

              "creators-row",

              "#creators",

              "Meet Everyone",
            )
          : ""
      }

      ${
        showAlbums && visibleAlbums.length
          ? homeSection(
              "Exclusive Albums",

              "Discover curated photo and video collections.",

              visibleAlbums
                .slice(0, filter === "albums" ? 24 : 8)
                .map(homeAlbumCard)
                .join(""),

              "home-content-grid",

              filter === "all" ? filterUrl("albums") : "",
            )
          : ""
      }

      ${
        showImages && visibleImages.length
          ? homeSection(
              "Latest Images",

              "Fresh moments from your favourite creators.",

              visibleImages
                .slice(0, filter === "images" ? 24 : 8)
                .map(homeImageCard)
                .join(""),

              "home-content-grid",

              filter === "all" ? filterUrl("images") : "",
            )
          : ""
      }

      ${
        showVideos && visibleVideos.length
          ? homeSection(
              "Latest Videos",

              "Watch the newest creator releases.",

              visibleVideos
                .slice(0, filter === "videos" ? 24 : 8)
                .map((video) => c.card(video))
                .join(""),

              "video-grid",

              filter === "all" ? filterUrl("videos") : "",
            )
          : ""
      }

      ${
        filter === "all" && visibleVideos.length > 1
          ? homeSection(
              "Popular Videos",

              "Discover the most watched videos.",

              [...visibleVideos]

                .sort((a, b) => Number(b.views || 0) - Number(a.views || 0))

                .slice(0, 4)

                .map((video) => c.card(video))

                .join(""),

              "video-grid",
            )
          : ""
      }

      ${
        !hasContent
          ? `

        <div class="home-empty-state">

          <span>✦</span>

          <h3>

            ${filter === "all" ? "More content coming soon" : `No ${esc(filter)} available yet`}

          </h3>

          <p>

            Explore creator profiles and discover
            their latest collections.

          </p>

          <a class="btn btn-primary"
             href="#creators">

            Discover Creators

          </a>

        </div>

      `
          : ""
      }

    </div>

  `;
}
