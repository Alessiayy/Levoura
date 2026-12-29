export function navbar(state, route, query = "") {
  const unread = state.notifications.filter((n) => !n.read).length;
  return `<header class="topbar"><label class="search">⌕ <input id="global-search" aria-label="Search" placeholder="Search creators, videos..." value="${route === "search" ? query : ""}"></label><div class="top-actions"><button class="icon-btn notice-btn" data-notices aria-label="Notifications">♢${unread ? `<b>${unread}</b>` : ""}</button><button class="icon-btn" data-theme aria-label="Toggle theme">◐</button>${
    state.user.id
      ? `<a href="#profile"><img class="avatar" 
    alt="Profile" src="${state.user.avatar}"></a>
<button type="button"
        class="btn navbar-signout"
        data-signout>
  Sign Out
</button>`
      : '<button class="btn btn-primary" data-auth>Sign in</button>'
  }</div></header>`;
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
