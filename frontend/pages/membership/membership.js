import { escapeHtml } from "../../js/utils/helpers.js";

export function renderMemberships(state) {
  const subscriptions = state.user.subscriptions || [];

  return `

    <div class="page-head">

      <h1 class="page-title">
        My Memberships
      </h1>

      <p>
        Manage your creator memberships and access.
      </p>

    </div>

    ${
      subscriptions.length
        ? `

      <div class="creator-membership-grid">

        ${subscriptions
          .map((sub) => {
            const creator = state.creators.find((c) => c.id === sub.creatorId);

            const expiry = new Date(sub.currentPeriodEnd);

            const active = String(sub.status).toUpperCase() === "ACTIVE" && expiry.getTime() > Date.now();

            const status = active ? "ACTIVE" : String(sub.status).toUpperCase() === "ACTIVE" ? "EXPIRED" : String(sub.status || "UNKNOWN").toUpperCase();

            return `

            <article class="creator-membership-card">

              ${
                creator?.avatar
                  ? `
                <img class="plan-avatar"
                     src="${escapeHtml(creator.avatar)}"
                     alt="">
              `
                  : ""
              }

              <span class="membership-status-label">

                ${escapeHtml(status)}

              </span>

              <h3>
                ${escapeHtml(creator?.name || "Creator")}
              </h3>

              <h4>

                ${escapeHtml(sub.planName || sub.plan?.name || "Membership")}

              </h4>

              <p>

                ${Number.isFinite(expiry.getTime()) ? `Access until ${expiry.toLocaleDateString("en-IN")}` : "No active access period"}

              </p>

              ${
                active
                  ? `

                <a class="btn btn-primary"
                   href="#creator?id=${sub.creatorId}&tab=media">

                  View Content

                </a>

              `
                  : `

                <a class="btn"
                   href="#creator?id=${sub.creatorId}&tab=memberships">

                  View Membership Plans

                </a>

              `
              }

            </article>

          `;
          })
          .join("")}

      </div>

    `
        : `

      <div class="media-empty">

        <h3>No memberships yet</h3>

        <p>
          Explore creators and discover membership plans.
        </p>

        <a class="btn btn-primary"
           href="#creators">

          Explore Creators

        </a>

      </div>

    `
    }
  `;
}
