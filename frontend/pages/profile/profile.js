export function renderProfile(state) {
  const u = state.user;
  return `<div class="page-head"><h1 class="page-title">Hello, ${u.name.split(" ")[0]}.</h1></div><section class="panel profile-editor"><div class="profile-row light"><img src="${u.avatar}"><div><h1>${u.name}</h1><p>${u.username} · ${u.email}</p></div></div>
${
  u.id
    ? `
  <div class="profile-account-actions">

    <button class="btn" data-profile>
      Edit Profile
    </button>

    <button class="btn profile-signout"
            data-signout>
      Sign Out
    </button>

  </div>
`
    : `
  <button class="btn btn-primary" data-auth>
    Sign In
  </button>
`
}
</section><div class="stats profile-summary">${[
    ["Memberships", u.subscriptions.filter((s) => s.status === "active").length],
    ["Favorites", u.favorites.length],
    ["History", u.history.length],
    ["Following", u.following.length],
  ]
    .map((x) => `<div class="stat"><small>${x[0]}</small><strong>${x[1]}</strong></div>`)
    .join("")}</div>`;
}
