import { escapeHtml } from "../../js/utils/helpers.js";

export function navbar(state, route, query = "") {
  const unread = state.notifications.filter((n) => !n.read).length;

  const user = state.user;

  const dark = user.settings?.theme === "dark";

  return `
    <header class="topbar levoura-topbar">

      <a class="mobile-brand"
         href="#home">

        <img
          src="/assets/branding/levoura-logo.png"
          alt="Levoura">

      </a>

      <label class="search levoura-search">

        <svg viewBox="0 0 24 24"
             fill="none"
             stroke="currentColor"
             stroke-width="1.8">

          <circle cx="11" cy="11" r="7"/>
          <path d="m16 16 5 5"/>

        </svg>

        <input
          id="global-search"
          aria-label="Search"
          placeholder="Search creators, media..."
          value="${route === "search" ? escapeHtml(query) : ""}"
          autocomplete="off">

      </label>

      <div class="top-actions">

        <button
          type="button"
          class="icon-btn notice-btn"
          data-notices
          title="Notifications"
          aria-label="Notifications">

          <svg viewBox="0 0 24 24"
               fill="none"
               stroke="currentColor"
               stroke-width="1.7"
               stroke-linecap="round"
               stroke-linejoin="round">

            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/>
            <path d="M10 21h4"/>

          </svg>

          ${unread ? `<b>${unread}</b>` : ""}

        </button>

        <button
          type="button"
          class="icon-btn"
          data-theme
          title="Switch theme"
          aria-label="Switch theme">

          ${
            dark
              ? `
                <svg viewBox="0 0 24 24"
                     fill="none"
                     stroke="currentColor"
                     stroke-width="1.7"
                     stroke-linecap="round">

                  <circle cx="12" cy="12" r="4"/>
                  <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>

                </svg>
              `
              : `
                <svg viewBox="0 0 24 24"
                     fill="none"
                     stroke="currentColor"
                     stroke-width="1.7"
                     stroke-linejoin="round">

                  <path d="M20.9 13.3A9 9 0 0 1 10.7 3.1 9 9 0 1 0 20.9 13.3Z"/>

                </svg>
              `
          }

        </button>

        <div class="navbar-divider"></div>

        ${
          user.id
            ? `
              <a href="#profile"
                 class="navbar-profile">

                <img
                  class="avatar"
                  src="${escapeHtml(user.avatar)}"
                  alt="Profile">

                <div class="navbar-user-info">

                  <strong>
                    ${escapeHtml(user.name)}
                  </strong>

                  <small>
                    ${user.role === "ADMIN" ? "Administrator" : "My Account"}
                  </small>

                </div>

              </a>

              <button
                type="button"
                class="btn navbar-signout"
                data-signout
                aria-label="Sign out"
                title="Sign out">

                <svg viewBox="0 0 24 24"
                     fill="none"
                     stroke="currentColor"
                     stroke-width="1.8"
                     stroke-linecap="round"
                     stroke-linejoin="round">

                  <path d="M10 17l5-5-5-5"/>
                  <path d="M15 12H3"/>
                  <path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5"/>

                </svg>

                <span>Sign Out</span>

              </button>
            `
            : `
              <button
                class="btn btn-primary"
                data-auth>
                Sign In
              </button>
            `
        }

      </div>

    </header>
  `;
}

export function mobileNavbar(route) {
  return `<nav class="mobile-nav">${[
    ["home", "⌂", "Home"],
    ["explore", "⌘", "Explore"],
    ["creators", "◉", "Creators"],
    ["favorites", "♡", "Saved"],
    ["profile", "○", "You"],
  ]
    .map((n) => `<a class="${route === n[0] ? "active" : ""}" href="#${n[0]}"><span>${n[1]}</span>${n[2]}</a>`)
    .join("")}</nav>`;
}
