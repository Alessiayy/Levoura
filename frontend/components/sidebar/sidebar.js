const icons = {
  home: `
    <path d="m3 10 9-7 9 7v10H3z"/>
    <path d="M9 20v-6h6v6"/>
  `,

  explore: `
    <circle cx="12" cy="12" r="9"/>
    <path d="m15 9-2 4-4 2 2-4z"/>
  `,

  creators: `
    <circle cx="9" cy="8" r="3"/>
    <path d="M3 21v-3a6 6 0 0 1 12 0v3"/>
    <path d="M16 5a3 3 0 0 1 0 6"/>
    <path d="M17 14a5 5 0 0 1 4 5v2"/>
  `,

  favorites: `
    <path d="M20.8 5.6a5.3 5.3 0 0 0-7.5 0L12 6.9l-1.3-1.3a5.3 5.3 0 0 0-7.5 7.5L12 22l8.8-8.9a5.3 5.3 0 0 0 0-7.5z"/>
  `,

  history: `
    <path d="M3 12a9 9 0 1 0 3-6.7"/>
    <path d="M3 3v6h6"/>
    <path d="M12 7v5l3 2"/>
  `,

  subscriptions: `
    <path d="m3 6 5 5 4-7 4 7 5-5-2 13H5z"/>
  `,

  settings: `
    <circle cx="12" cy="12" r="3"/>
    <path d="M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M19 5l-3 3M8 16l-3 3"/>
    <circle cx="12" cy="12" r="7"/>
  `,

  admin: `
    <rect x="3" y="3" width="7" height="7" rx="1"/>
    <rect x="14" y="3" width="7" height="7" rx="1"/>
    <rect x="3" y="14" width="7" height="7" rx="1"/>
    <rect x="14" y="14" width="7" height="7" rx="1"/>
  `,
};

const items = [
  ["home", "Home"],
  ["explore", "Explore"],
  ["creators", "Creators"],
  ["favorites", "Favorites"],
  ["history", "History"],
  ["subscriptions", "Memberships"],
];

function link(item, route) {
  const active = route === item[0];

  return `
    <a class="nav-link ${active ? "active" : ""}"
       href="#${item[0]}"
       ${active ? 'aria-current="page"' : ""}>

      <svg class="sidebar-icon"
           width="21"
           height="21"
           viewBox="0 0 24 24"
           fill="none"
           stroke="currentColor"
           stroke-width="1.7"
           stroke-linecap="round"
           stroke-linejoin="round"
           aria-hidden="true">

        ${icons[item[0]] || ""}

      </svg>

      <span>${item[1]}</span>

    </a>
  `;
}

export function sidebar(route, state) {
  const isAdmin = Boolean(state?.user?.id) && state.user.role === "ADMIN" && !state.offline;

  return `
    <aside class="sidebar">

      <a class="brand"
         href="#home"
         aria-label="Levoura Home">

        <img
          class="levoura-brand-logo"
          src="/assets/branding/levoura-logo.png"
          alt="Levoura">

      </a>

      <div class="sidebar-navigation">

        <div class="nav-label">Discover</div>

        ${items
          .slice(0, 3)
          .map((item) => link(item, route))
          .join("")}

        <div class="nav-label">Your Space</div>

        ${items
          .slice(3)
          .map((item) => link(item, route))
          .join("")}

      </div>

      <div class="sidebar-foot">

        ${link(["settings", "Settings"], route)}

        ${isAdmin ? link(["admin", "Leader Studio"], route) : ""}

      </div>

    </aside>
  `;
}
