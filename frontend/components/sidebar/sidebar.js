const items = [
  ["home", "⌂", "Home"],
  ["explore", "⌘", "Explore"],
  ["creators", "◉", "Creators"],
  ["favorites", "♡", "Favorites"],
  ["history", "↻", "History"],
  ["subscriptions", "✦", "Memberships"],
];

const link = (item, route) => `
  <a class="nav-link ${route === item[0] ? "active" : ""}"
     href="#${item[0]}">

    <span>${item[1]}</span>
    <span>${item[2]}</span>

  </a>
`;

export function sidebar(route, state) {
  const isAdmin = Boolean(state?.user?.id) && state.user.role === "ADMIN" && !state.offline;

  return `
    <aside class="sidebar">

      <a class="brand" href="#home" aria-label="Levoura Home">
  <img
    class="levoura-brand-logo"
    src="/assets/branding/levoura-logo.png"
    alt="Levoura">
</a>

      <div class="nav-label">Discover</div>

      ${items
        .slice(0, 3)
        .map((x) => link(x, route))
        .join("")}

      <div class="nav-label">Your space</div>

      ${items
        .slice(3)
        .map((x) => link(x, route))
        .join("")}

      <div class="sidebar-foot">

        ${link(["settings", "⚙", "Settings"], route)}

        ${isAdmin ? link(["admin", "◇", "Leader Studio"], route) : ""}

      </div>

    </aside>
  `;
}
