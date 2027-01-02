import { escapeHtml } from "../../js/utils/helpers.js";

const esc = (value) => escapeHtml(String(value ?? ""));

export function renderProfile(state) {
  const u = state.user;

  const memberships = (u.subscriptions || []).filter((s) => String(s.status).toUpperCase() === "ACTIVE" && new Date(s.currentPeriodEnd).getTime() > Date.now()).length;

  const stats = [
    ["Memberships", memberships, "✦", "#subscriptions"],

    ["Favorites", (u.favorites || []).length, "♡", "#favorites"],

    ["History", (u.history || []).length, "↻", "#history"],

    ["Following", (u.following || []).length, "◎", "#creators"],
  ];

  return `
    <div class="account-page">

      <div class="account-heading">
        <h1>My Account</h1>
      </div>

      ${
        u.id
          ? `
            <section class="account-profile-card">

              <div class="account-profile-details">

                <img
                  class="account-avatar"
                  src="${esc(u.avatar)}"
                  alt="${esc(u.name)}">

                <div class="account-profile-text">

                  <h2>${esc(u.name)}</h2>

                  <span>${esc(u.username)}</span>

                  <p>${esc(u.email)}</p>

                </div>

              </div>

              <div class="account-actions">

                <button class="btn"
                        data-profile>

                  Edit Profile

                </button>

                <button class="btn profile-signout"
                        data-signout>

                  Sign Out

                </button>

              </div>

            </section>

            <div class="account-stats">

              ${stats
                .map(
                  ([label, count, icon, href]) => `
                    <a class="account-stat"
                       href="${href}">

                      <span class="account-stat-icon">
                        ${icon}
                      </span>

                      <strong>${count}</strong>

                      <small>${label}</small>

                    </a>
                  `,
                )
                .join("")}

            </div>

            <a class="account-menu-link"
               href="#settings">

              <span>⚙ Settings</span>

              <span>›</span>

            </a>

            ${
              u.role === "ADMIN" && !state.offline
                ? `
                  <a class="account-menu-link"
                     href="#admin">

                    <span>◇ Leader Studio</span>

                    <span>›</span>

                  </a>
                `
                : ""
            }

          `
          : `
            <section class="account-profile-card">

              <h2>Welcome to Levoura</h2>

              <button class="btn btn-primary"
                      data-auth>

                Sign In

              </button>

            </section>
          `
      }

    </div>
  `;
}
