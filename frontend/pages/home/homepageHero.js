import { escapeHtml } from "../../js/utils/helpers.js";

export function renderHomepageHero(state) {
  const saved = state.homeHero;

  const activeCreators = state.creators.filter((c) => c.active !== false);

  const selectedCreator = activeCreators.find((c) => c.id === saved?.creatorId);

  const configured = Boolean(selectedCreator && saved?.imageUrl);

  const creator = selectedCreator || activeCreators.find((c) => c.verified) || activeCreators[0];

  const image = configured ? saved.imageUrl : creator?.cover || "";

  const title = configured ? saved.title : "Something beautiful, every day.";

  const description = configured ? saved.description : "Thoughtful stories, private premieres, and a softer kind of inspiration.";

  const preview = state.videos.find((v) => v.creatorId === creator?.id && v.status === "published" && v.visibility === "FREE" && !v.albumId);

  return `
    <section class="hero home-managed-hero">

      ${
        image
          ? `
          <img
            class="homepage-hero-image"
            src="${escapeHtml(image)}"
            alt="">
        `
          : ""
      }

      <div class="hero-content">

        ${
          creator
            ? `
              <button
                class="eyebrow creator-name-btn"
                data-open-creator="${escapeHtml(creator.id)}">

                Levoura Original · ${escapeHtml(creator.name)}

              </button>
            `
            : '<div class="eyebrow">Levoura</div>'
        }

        <h1>${escapeHtml(title)}</h1>

        <p>${escapeHtml(description)}</p>

        <div class="actions">

          ${
            preview
              ? `
                <button
                  class="btn btn-primary"
                  data-open-video="${escapeHtml(preview.id)}">

                  ▶ Watch Preview

                </button>
              `
              : creator
                ? `
                  <button
                    class="btn btn-primary"
                    data-open-creator="${escapeHtml(creator.id)}">

                    Explore Profile

                  </button>
                `
                : `
                  <a href="#creators"
                     class="btn btn-primary">

                    Explore Creators

                  </a>
                `
          }

          ${
            creator
              ? `
                <button
                  class="btn btn-ghost"
                  data-join="${escapeHtml(creator.id)}">

                  ✦ Join ${escapeHtml(creator.name.split(" ")[0])}

                </button>
              `
              : ""
          }

        </div>

      </div>

    </section>
  `;
}
