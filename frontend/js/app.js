import { store } from "./state.js";
import { request, auth, setCsrfToken } from "./api/client.js";
import { readRoute, onRouteChange, go } from "./router.js";
import { sidebar } from "../components/sidebar/sidebar.js";
import { navbar, mobileNavbar } from "../components/navbar/navbar.js";
import { openModal, closeModal } from "../components/modal/modal.js";
import { toast } from "../components/toast/toast.js";
import { hideLoader } from "../components/loader/loader.js";
import { sanitizeStreamtapeUrl } from "./utils/validators.js";
import { media } from "./seed.js";
import { renderHome } from "../pages/home/home.js";
import { renderExplore } from "../pages/explore/explore.js";
import { renderSearch } from "../pages/search/search.js";
import { renderCreators } from "../pages/creators/creators.js";
import { renderCreator } from "../pages/creator/creator.js";
import { renderVideo } from "../pages/video/video.js";
import { renderFavorites } from "../pages/favorites/favorites.js";
import { renderHistory } from "../pages/history/history.js";
import { renderMemberships } from "../pages/membership/membership.js";
import { renderProfile } from "../pages/profile/profile.js";
import { renderSettings } from "../pages/settings/settings.js";
import { notificationList } from "../pages/notifications/notifications.js";
import { imageForm } from "../pages/studio/imageForms.js";
import { initLightbox } from "../components/lightbox/lightbox.js";
import { renderStudio, videoRows } from "../pages/studio/studio.js";
import { albumForm } from "../pages/creator/albums.js";
import { escapeHtml } from "./utils/helpers.js";

import { openMembershipEditor } from "../pages/studio/memberships.js";
import { videoForm, creatorForm, categoryForm, tierForm } from "../pages/studio/forms.js";
const pages = {
  home: renderHome,
  explore: renderExplore,
  search: renderSearch,
  creators: renderCreators,
  creator: renderCreator,
  video: renderVideo,
  favorites: renderFavorites,
  history: renderHistory,
  subscriptions: renderMemberships,
  profile: renderProfile,
  settings: renderSettings,
  admin: renderStudio,
};
const getState = () => store.get(),
  findVideo = (id) => getState().videos.find((v) => v.id === id),
  findCreator = (id) => getState().creators.find((c) => c.id === id);
function render() {
  const focusedInput = document.activeElement;

  const preserveSearchFocus = ["global-search", "creator-search"].includes(focusedInput?.id);

  const searchInputId = preserveSearchFocus ? focusedInput.id : null;

  const selectionStart = preserveSearchFocus ? focusedInput.selectionStart : null;

  const selectionEnd = preserveSearchFocus ? focusedInput.selectionEnd : null;

  const state = getState();

  let route = readRoute();

  const isAdmin = Boolean(state.user?.id) && state.user.role === "ADMIN" && !state.offline;

  // Prevent unauthorized access to Leader Studio

  if (route.name === "admin" && !isAdmin) {
    window.history.replaceState(null, "", "#home");

    route = readRoute();
  }

  const page = pages[route.name];

  document.querySelector("#app").innerHTML = `
    <div class="app-shell
      ${route.name === "admin" ? "admin-shell" : ""}">

      ${sidebar(route.name, state)}

      <main class="main">

        ${navbar(state, route.name, route.params.q || "")}

        <div class="page page-enter">

          ${
            page
              ? page(state, route.params)
              : `
                <div class="empty">
                  <h2>Page not found</h2>
                  <a href="#home">Back home</a>
                </div>
              `
          }

        </div>

      </main>

      ${mobileNavbar(route.name)}

    </div>
  `;

  if (preserveSearchFocus && ((searchInputId === "global-search" && route.name === "search") || (searchInputId === "creator-search" && route.name === "creators"))) {
    const input = document.getElementById(searchInputId);

    if (input) {
      input.focus({
        preventScroll: true,
      });

      input.setSelectionRange(selectionStart ?? input.value.length, selectionEnd ?? input.value.length);
    }
  }

  hideLoader();
}

function recordHistory(id, played = true) {
  store.update((s) => {
    const previous = s.user.history.find((x) => x.videoId === id),
      history = s.user.history.filter((x) => x.videoId !== id);
    history.unshift({ videoId: id, watchedAt: new Date().toISOString(), progress: played ? Math.min(92, (previous?.progress || 10) + 18) : previous?.progress || 8 });
    s.user.history = history.slice(0, 30);
  });
}
function joinCreator(id) {
  go("creator", {
    id,
    tab: "memberships",
  });
}
function confirmAction(title, text, action, id = "") {
  openModal(title, `<p>${text}</p><div class="actions end"><button class="btn" data-close>Cancel</button><button class="btn danger" data-confirm="${action}|${id}">Confirm</button></div>`);
}
function profileForm() {
  const user = getState().user;

  openModal(
    "Edit Profile",

    `
    <form id="profile-form" class="form-grid">

      <div class="field full">

        <div class="profile-photo-editor">

          <img
            id="profile-avatar-preview"
            src="${escapeHtml(user.avatar)}"
            alt="Profile picture">

          <div class="profile-photo-controls">

            <label>Profile Picture</label>

            <input
              id="profile-avatar-file"
              type="file"
              name="avatar"
              accept="image/jpeg,image/png,image/webp">

            <small>
              JPG, PNG, WebP · Maximum 10 MB
            </small>

          </div>

        </div>

      </div>

      <div class="field">

        <label>Full Name</label>

        <input
          name="name"
          value="${escapeHtml(user.name)}"
          maxlength="80"
          required>

      </div>

      <div class="field">

        <label>Username</label>

        <input
          name="username"
          value="${escapeHtml(user.username.replace(/^@/, ""))}"
          maxlength="30"
          required>

      </div>

      <div class="field full">

        <label>Email Address</label>

        <input
          type="email"
          value="${escapeHtml(user.email)}"
          readonly>

        <small>
          Your registered email address.
        </small>

      </div>

      <div class="field full">

        <button
          type="submit"
          class="btn btn-primary profile-save-btn">

          Save Profile

        </button>

      </div>

    </form>
    `,
  );
}

function authForm(mode = "signin") {
  const isLogin = mode === "signin";

  openModal(
    isLogin ? "Welcome back" : "Create your account",
    `
    <div class="auth-container">

      <div class="auth-brand">Levoura ✦</div>

      <p class="auth-subtitle">
        ${isLogin ? "Sign in to continue to Levoura." : "Join the Levoura community."}
      </p>

      <div class="auth-tabs">
        <button type="button"
          data-auth-mode="signin"
          class="${isLogin ? "active" : ""}">
          Sign In
        </button>

        <button type="button"
          data-auth-mode="signup"
          class="${!isLogin ? "active" : ""}">
          Sign Up
        </button>
      </div>

      <form id="${isLogin ? "auth-form" : "register-form"}"
        class="form-grid">

        ${
          !isLogin
            ? `
          <div class="field full">
            <label>Full Name</label>
            <input name="name"
              placeholder="Enter your full name"
              minlength="2"
              maxlength="80"
              autocomplete="name"
              required>
          </div>

          <div class="field full">
            <label>Username</label>
            <input name="username"
              placeholder="Choose your username"
              pattern="[a-z0-9_]{3,30}"
              autocomplete="username"
              required>
            <small>Lowercase letters, numbers and underscores.</small>
          </div>
        `
            : ""
        }

        <div class="field full">
          <label>Email Address</label>
          <input name="email"
            type="email"
            placeholder="you@example.com"
            autocomplete="email"
            required>
        </div>

        <div class="field full">
          <label>Password</label>

          <div class="auth-password">
            <input name="password"
              type="password"
              placeholder="Enter your password"
              minlength="10"
              maxlength="128"
              autocomplete="${isLogin ? "current-password" : "new-password"}"
              required>

            <button type="button"
              data-password-toggle>
              Show
            </button>
          </div>
        </div>

        ${
          !isLogin
            ? `
          <div class="field full">
            <label>Confirm Password</label>
            <input name="confirmPassword"
              type="password"
              placeholder="Confirm your password"
              autocomplete="new-password"
              required>
          </div>
        `
            : ""
        }

        <button type="submit"
          class="btn btn-primary auth-submit">
          ${isLogin ? "Sign In" : "Create Account"}
        </button>

      </form>

      <div class="auth-footer">
        ${isLogin ? "Don't have an account?" : "Already have an account?"}

        <button type="button"
          data-auth-mode="${isLogin ? "signup" : "signin"}">
          ${isLogin ? "Sign Up" : "Sign In"}
        </button>
      </div>

    </div>
    `,
  );
}

document.addEventListener("click", (event) => {
  if (event.target.closest("[data-auth]")) authForm();
});
document.addEventListener("click", (event) => {
  if (event.target.closest("[data-add-video]") && getState().user.role === "ADMIN")
    queueMicrotask(() => {
      const form = document.querySelector("#video-form");
      if (!form || form.elements.creatorId) return;
      const field = document.createElement("div");
      field.className = "field full";
      field.innerHTML = `<label>Creator owner</label><select name="creatorId" required>${getState()
        .creators.map((c) => `<option value="${c.id}">${c.name}</option>`)
        .join("")}</select>`;
      form.prepend(field);
    });
});
document.addEventListener(
  "click",
  async (event) => {
    const button = event.target.closest("[data-favorite],[data-follow],[data-play]");
    if (!button) return;
    if (!getState().user.id) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return authForm();
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    try {
      if (button.dataset.favorite) {
        const id = button.dataset.favorite,
          on = getState().user.favorites.includes(id);
        await request(`/me/favorites/${id}`, { method: on ? "DELETE" : "PUT" });
      }
      if (button.dataset.follow) {
        const id = button.dataset.follow,
          on = getState().user.following.includes(id);
        await request(`/me/follows/${id}`, { method: on ? "DELETE" : "PUT" });
      }
      if (button.dataset.play) {
        const id = button.dataset.play;
        const playback = await request(`/videos/${id}/playback`);
        await request(`/me/history/${id}`, { method: "PUT", body: { progressSeconds: 0, completed: false } });
        if (playback.url) window.open(playback.url, "_blank", "noopener");
      }
      await store.hydrate();
      render();
    } catch (error) {
      toast(error.message, "error");
    }
  },
  true,
);

document.addEventListener(
  "submit",
  async (event) => {
    const form = event.target;

    if (!["auth-form", "register-form"].includes(form.id)) {
      return;
    }

    event.preventDefault();
    event.stopImmediatePropagation();

    const data = Object.fromEntries(new FormData(form));
    const button = form.querySelector('[type="submit"]');
    const isLogin = form.id === "auth-form";

    if (!isLogin && data.password !== data.confirmPassword) {
      return toast("Passwords do not match.", "error");
    }

    delete data.confirmPassword;

    const originalText = button.textContent;

    button.disabled = true;
    button.textContent = isLogin ? "Signing in..." : "Creating account...";

    try {
      if (isLogin) {
        await auth.login(data);
      } else {
        await auth.register(data);
      }

      await store.hydrate();

      closeModal();
      toast("✓ Welcome to Levoura");
      render();
    } catch (error) {
      toast(error.message, "error");
    } finally {
      button.disabled = false;
      button.textContent = originalText;
    }
  },
  true,
);

document.addEventListener(
  "submit",

  async (event) => {
    const form = event.target;

    if (form.id !== "profile-form") return;

    event.preventDefault();
    event.stopImmediatePropagation();

    const button = form.querySelector('button[type="submit"]');

    button.disabled = true;
    button.textContent = "Saving...";

    try {
      const data = new FormData(form);

      const avatar = data.get("avatar");

      if (avatar?.size > 10 * 1024 * 1024) {
        throw new Error("Profile picture must be maximum 10 MB.");
      }

      const saved = await request("/me/profile", {
        method: "PATCH",
        body: data,
      });

      const user = getState().user;

      user.name = saved.name;
      user.username = `@${saved.username}`;

      if (saved.avatarUrl) {
        user.avatar = saved.avatarUrl;
      }

      closeModal();

      render();

      toast("Profile updated successfully.");
    } catch (error) {
      toast(error.message, "error");
    } finally {
      button.disabled = false;
      button.textContent = "Save Profile";
    }
  },

  true,
);

function uploadWithProgress(upload, file, progress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(upload.method, upload.url);
    Object.entries(upload.headers || {}).forEach(([key, value]) => xhr.setRequestHeader(key, value));
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        progress.hidden = false;
        progress.value = Math.round((e.loaded / e.total) * 100);
      }
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("Cloud upload failed.")));
    xhr.onerror = () => reject(new Error("Cloud upload failed."));
    xhr.send(file);
  });
}
document.addEventListener("change", (event) => {
  if (event.target.id !== "video-source") return;
  const form = event.target.form,
    source = event.target.value;
  form.querySelectorAll("[data-source-panel]").forEach((panel) => (panel.hidden = panel.dataset.sourcePanel !== source));
  const file = form.elements.videoFile;
  if (file) file.required = source === "CLOUD_UPLOAD" && !form.dataset.id;
});
document.addEventListener("input", (event) => {
  if (event.target.name !== "streamtapeUrl") return;
  const preview = document.querySelector("#streamtape-preview"),
    embed = sanitizeStreamtapeUrl(event.target.value);
  preview.hidden = !embed;
  preview.innerHTML = embed
    ? `<iframe src="${embed}" title="Streamtape preview" loading="lazy" sandbox="allow-scripts allow-same-origin allow-forms allow-presentation" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen></iframe>`
    : "";
});
document.addEventListener(
  "submit",
  async (event) => {
    const form = event.target;
    if (form.id !== "video-form") return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const data = Object.fromEntries(new FormData(form)),
      payload = {
        title: data.title,
        description: data.description,
        categoryId: data.categoryId,
        creatorId: form.dataset.albumCreator || data.creatorId || undefined,
        visibility: form.dataset.albumId ? "FREE" : data.visibility,
        status: form.dataset.albumId ? "DRAFT" : data.status,
        sourceType: data.sourceType,
        streamtapeUrl: data.streamtapeUrl || undefined,
        externalUrl: data.externalUrl || undefined,
      };
    try {
      if (form.dataset.id) {
        await request(`/creator/videos/${form.dataset.id}`, { method: "PATCH", body: payload });
        toast("✓ Video saved");
      } else if (data.sourceType === "CLOUD_UPLOAD") {
        const file = form.elements.videoFile.files[0];
        if (!file) throw new Error("Choose a video file.");
        const initialized = await request("/creator/videos", { method: "POST", body: { ...payload, mimeType: file.type, bytes: file.size } });
        await uploadWithProgress(initialized.upload, file, form.querySelector("#upload-progress"));
        await request(`/creator/videos/${initialized.video.id}/complete`, { method: "POST" });
        if (form.dataset.albumId) {
          await attachAlbumMedia(form, "VIDEO", initialized.video.id || initialized.video._id);
        } else if (data.status === "PUBLISHED") {
          await request(`/creator/videos/${initialized.video.id || initialized.video._id}`, {
            method: "PATCH",
            body: { status: "PUBLISHED" },
          });
        }
        toast("✓ Upload complete; processing status saved");
      } else {
        const created = await request("/creator/videos", {
          method: "POST",
          body: payload,
        });

        await attachAlbumMedia(form, "VIDEO", created.video.id || created.video._id);
        toast("✓ Video saved");
      }
      await store.hydrate();
      closeModal();
      render();
    } catch (error) {
      toast(error.message, "error");
    }
  },
  true,
);
document.addEventListener("click", (event) => {
  const button = event.target.closest("button,[data-open-video],[data-open-creator]");
  if (!button) return;
  const d = button.dataset;
  if (d.openVideo) go("video", { id: d.openVideo });
  if (d.openCreator) go("creator", { id: d.openCreator });
  if (d.favorite) {
    event.stopPropagation();
    store.update((s) => {
      const index = s.user.favorites.indexOf(d.favorite);
      index >= 0 ? s.user.favorites.splice(index, 1) : s.user.favorites.push(d.favorite);
    });
    toast(getState().user.favorites.includes(d.favorite) ? "✓ Added to favorites" : "Removed from favorites");
    render();
  }
  if (d.follow) {
    store.update((s) => {
      const index = s.user.following.indexOf(d.follow);
      index >= 0 ? s.user.following.splice(index, 1) : s.user.following.push(d.follow);
    });
    render();
  }
  if (d.join) joinCreator(d.join);
  if (d.subscribe) {
    const [cid, tid, level] = d.subscribe.split("|");
    activateMembership(cid, tid, +level);
  }
  if (d.play) {
    recordHistory(d.play, true);
    toast("Demo playback progress saved");
    render();
  }
  if (d.notices !== undefined) {
    store.update((s) => s.notifications.forEach((n) => (n.read = true)));
    openModal("Notifications", notificationList(getState()));
  }
  if (d.theme !== undefined) toggleSetting("theme");
  if (d.setting) toggleSetting(d.setting);
  if (d.filter !== undefined) go("explore", { category: d.filter });
  if (d.sort) {
    const state = getState(),
      items = [...state.videos.filter((v) => v.status === "published")].sort(d.sort === "popular" ? (a, b) => b.views - a.views : (a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
    document.querySelector("#explore-grid").innerHTML = items.map((v) => document.createRange().createContextualFragment("") && "").join("");
    go("explore");
  }
  if (d.clearHistory !== undefined) confirmAction("Clear history?", "Remove all local watch progress.", "clearHistory");
  if (d.reset !== undefined) confirmAction("Reset demo data?", "Restore the original Levoura content.", "reset");
  if (d.profile !== undefined) profileForm();
  if (d.addVideo !== undefined) videoForm(getState());
  if (d.editVideo) videoForm(getState(), findVideo(d.editVideo));
  if (d.toggleVideo) {
    store.update((s) => {
      const video = s.videos.find((v) => v.id === d.toggleVideo);
      video.status = video.status === "published" ? "draft" : "published";
    });
    toast("Video status updated");
    render();
  }
  if (d.deleteVideo) {
    confirmAction("Delete Video?", "This video and its managed storage assets will be permanently removed.", "deleteVideo", d.deleteVideo);
  }
  if (d.addCreator !== undefined) creatorForm(getState());
  if (d.editCreator)
    creatorForm(
      getState(),
      getState().adminCreators?.find((c) => c.id === d.editCreator),
    );
  if (d.deleteCreator)
    if (d.deleteCreator) {
      const creator = getState().adminCreators?.find((c) => c.id === d.deleteCreator);

      if (creator) {
        openCreatorDeleteModal(creator);
      }
    }
  if (d.addCategory !== undefined) categoryForm();
  if (d.editCategory) {
    const category = getState().adminCategories.find((c) => c.id === d.editCategory);

    if (category) categoryForm(category);
  }
  if (d.deleteCategory)
    confirmAction(
      "Delete category?",
      getState().videos.some((v) => v.category === getState().categories.find((c) => c.id === d.deleteCategory)?.name) ? "Reassign videos first." : "Remove this category.",
      "deleteCategory",
      d.deleteCategory,
    );
  if (d.manageTiers) {
    return openMembershipEditor(findCreator(d.manageTiers), render);
  }
  if (d.addTier) {
    const creator = findCreator(d.addTier);
    store.update(() => creator.tiers.push({ id: `${creator.id}-${Date.now()}`, name: "New tier", price: 12.99, level: creator.tiers.length, features: ["Exclusive content"] }));
    tierForm(creator);
  }
  if (d.deleteTier) {
    const [cid, tid] = d.deleteTier.split("|"),
      creator = findCreator(cid);
    if (creator.tiers.length < 2) return toast("A creator needs one tier", "error");
    store.update(() => (creator.tiers = creator.tiers.filter((t) => t.id !== tid)));
    tierForm(creator);
  }
  if (d.cancelSub) confirmAction("Cancel membership?", "Deactivate this demo membership.", "cancelSub", d.cancelSub);
  if (d.confirm) {
    const [action, id] = d.confirm.split("|");
    confirmed(action, id);
  }
  if (d.close !== undefined || event.target.classList.contains("modal-backdrop")) closeModal();
});
async function activateMembership(_creatorId, tierId) {
  try {
    const result = await request("/subscriptions/checkout", { method: "POST", body: { planId: tierId } });
    closeModal();
    toast(`Checkout created: ${result.checkout.id}`);
  } catch (error) {
    toast(error.message, "error");
  }
}
function confirmed(action, id) {
  const state = getState();
  if (action === "clearHistory") store.update((s) => (s.user.history = []));
  if (action === "reset") store.reset();
  if (action === "cancelSub")
    store.update((s) => {
      const sub = s.user.subscriptions.find((x) => x.creatorId === id);
      if (sub) sub.status = "cancelled";
    });
  if (action === "deleteVideo")
    store.update((s) => {
      s.videos = s.videos.filter((v) => v.id !== id);
      s.user.favorites = s.user.favorites.filter((v) => v !== id);
      s.user.history = s.user.history.filter((v) => v.videoId !== id);
    });
  if (action === "deleteCreator") {
    if (state.videos.some((v) => v.creatorId === id)) return toast("Reassign or delete videos first", "error");
    store.update((s) => (s.creators = s.creators.filter((c) => c.id !== id)));
  }
  if (action === "deleteCategory") {
    const category = state.categories.find((c) => c.id === id);
    if (state.videos.some((v) => v.category === category?.name)) return toast("Reassign videos first", "error");
    store.update((s) => (s.categories = s.categories.filter((c) => c.id !== id)));
  }
  closeModal();
  toast("Changes saved");
  render();
}
function toggleSetting(key) {
  store.update((s) => {
    if (key === "theme") s.user.settings.theme = s.user.settings.theme === "dark" ? "light" : "dark";
    else s.user.settings[key] = !s.user.settings[key];
  });
  document.documentElement.dataset.theme = getState().user.settings.theme;
  document.documentElement.classList.toggle("reduce-motion", getState().user.settings.reducedMotion);
  render();
}

document.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.target,
    data = Object.fromEntries(new FormData(form));
  if (form.id === "membership-form") {
    const creator = findCreator(form.dataset.id),
      tier = creator.tiers.find((t) => t.id === data.tier);
    return activateMembership(creator.id, tier.id, tier.level);
  }
  if (form.id === "video-form") {
    if (data.provider === "streamtape" && data.embedUrl && !sanitizeStreamtapeUrl(data.embedUrl)) return toast("Use a valid HTTPS Streamtape URL", "error");
    const id = form.dataset.id || `v${Date.now()}`;
    store.update((s) => {
      const old = s.videos.find((v) => v.id === id),
        record = {
          id,
          title: data.title,
          creatorId: data.creatorId,
          category: data.category,
          description: data.description || "A Levoura exclusive.",
          thumbnail: data.thumbnail || old?.thumbnail || media.video[2],
          duration: data.duration || "12:30",
          accessLevel: +data.accessLevel,
          provider: data.provider,
          embedUrl: data.embedUrl || "",
          status: data.status,
          publishedAt: old?.publishedAt || new Date().toISOString(),
          views: old?.views || 0,
          likes: old?.likes || 0,
          featured: old?.featured || false,
        };
      old ? Object.assign(old, record) : s.videos.unshift(record);
    });
    finish(form.dataset.id ? "Video updated" : "Video published");
  }
  if (form.id === "creator-form") {
    const id = form.dataset.id || `c${Date.now()}`;
    store.update((s) => {
      const old = s.creators.find((c) => c.id === id),
        record = {
          id,
          name: data.name,
          username: data.username.startsWith("@") ? data.username : "@" + data.username,
          category: data.category,
          avatar: data.avatar || old?.avatar || media.avatar[0],
          cover: data.cover || old?.cover || media.cover[0],
          bio: data.bio || "",
          followers: old?.followers || 0,
          subscribers: old?.subscribers || 0,
          verified: old?.verified || false,
          active: true,
          tiers: old?.tiers || [
            { id: `${id}-free`, name: "Free", price: 0, level: 0, features: ["Public previews"] },
            { id: `${id}-rose`, name: "Rose", price: 4.99, level: 1, features: ["Premium videos"] },
          ],
        };
      old ? Object.assign(old, record) : s.creators.push(record);
    });
    finish(form.dataset.id ? "Creator updated" : "Creator created");
  }
  if (form.id === "category-form") {
    const id = form.dataset.id || `cat${Date.now()}`,
      old = getState().categories.find((c) => c.id === id),
      oldName = old?.name;
    store.update((s) => {
      if (old) {
        old.name = data.name;
        old.description = data.description;
        s.videos.filter((v) => v.category === oldName).forEach((v) => (v.category = data.name));
      } else s.categories.push({ id, name: data.name, description: data.description, active: true });
    });
    finish(form.dataset.id ? "Category updated" : "Category created");
  }
  if (form.id === "tier-form") {
    const creator = findCreator(form.dataset.id);
    store.update(() =>
      creator.tiers.forEach((t) => {
        t.name = data[`n_${t.id}`];
        t.price = +data[`p_${t.id}`];
      }),
    );
    finish("Memberships updated");
  }
  if (form.id === "profile-form") {
    store.update((s) => Object.assign(s.user, { name: data.name, username: data.username, email: data.email, avatar: data.avatar || s.user.avatar }));
    finish("Profile saved");
  }
});
function finish(message) {
  closeModal();
  toast(`✓ ${message}`);
  render();
}
document.addEventListener("change", (event) => {
  if (event.target.id === "thumbnail-file" && event.target.files[0]) {
    const file = event.target.files[0];
    if (file.size > 2500000) return toast("Choose an image under 2.5 MB", "error");
    const reader = new FileReader();
    reader.onload = () => {
      document.querySelector("#thumbnail-data").value = reader.result;
      const preview = document.querySelector("#thumbnail-preview");
      preview.src = reader.result;
      preview.style.display = "block";
    };
    reader.readAsDataURL(file);
  }
  if (event.target.id === "analytics-range") go("admin", { view: "analytics", range: event.target.value });
  if (event.target.id === "creator-filter") go("creators", { category: event.target.value, q: readRoute().params.q || "" });
  if (event.target.id === "admin-video-status") filterVideos();
});
let debounce;

document.addEventListener("input", (event) => {
  const input = event.target;

  if (input.id === "global-search") {
    clearTimeout(debounce);

    debounce = setTimeout(() => {
      if (input.isConnected && document.activeElement === input) {
        go("search", {
          q: input.value,
        });
      }
    }, 400);

    return;
  }

  if (input.id === "creator-search") {
    clearTimeout(debounce);

    debounce = setTimeout(() => {
      if (input.isConnected && document.activeElement === input) {
        go("creators", {
          ...readRoute().params,
          q: input.value,
        });
      }
    }, 400);

    return;
  }

  if (input.id === "admin-video-search") {
    filterVideos();
  }
});
function filterVideos() {
  const q = (document.querySelector("#admin-video-search")?.value || "").toLowerCase(),
    status = (document.querySelector("#admin-video-status")?.value || "All").toLowerCase(),
    state = getState(),
    items = state.videos.filter((v) => (v.title + (state.creators.find((c) => c.id === v.creatorId)?.name || "") + v.category).toLowerCase().includes(q) && (status === "all" || v.status === status));
  document.querySelector("#video-table").innerHTML = videoRows(state, items);
}
await store.hydrate();
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeModal();
  const card = event.target.closest?.("[data-open-video]");
  if (card && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault();
    go("video", { id: card.dataset.openVideo });
  }
});
onRouteChange(render);
document.documentElement.dataset.theme = getState().user.settings.theme;
document.documentElement.classList.toggle("reduce-motion", getState().user.settings.reducedMotion);
render();

// Save categories using the backend API
document.addEventListener(
  "submit",
  async (event) => {
    const form = event.target;

    if (form.id !== "category-form") return;

    event.preventDefault();
    event.stopImmediatePropagation();

    const data = Object.fromEntries(new FormData(form));
    const button = form.querySelector('button[type="submit"]');

    const payload = {
      name: data.name.trim(),
      slug: data.slug.trim(),
      description: data.description.trim(),
      active: data.active === "true",
    };

    if (button) button.disabled = true;

    try {
      const categoryId = form.dataset.id;

      await request(categoryId ? `/admin/categories/${categoryId}` : "/admin/categories", {
        method: categoryId ? "PATCH" : "POST",
        body: payload,
      });

      await store.hydrate();
      closeModal();
      render();

      toast(categoryId ? "✓ Category updated" : "✓ Category created");
    } catch (error) {
      toast(error.message, "error");
    } finally {
      if (button) button.disabled = false;
    }
  },
  true,
);

// Delete categories using the backend API
document.addEventListener(
  "click",
  async (event) => {
    const button = event.target.closest("[data-confirm]");

    if (!button) return;

    const [action, categoryId] = button.dataset.confirm.split("|");

    if (action !== "deleteCategory") return;

    event.preventDefault();
    event.stopImmediatePropagation();

    button.disabled = true;

    try {
      await request(`/admin/categories/${categoryId}`, {
        method: "DELETE",
      });

      await store.hydrate();
      closeModal();
      render();
      toast("✓ Category deleted");
    } catch (error) {
      toast(error.message, "error");
    } finally {
      button.disabled = false;
    }
  },
  true,
);

document.addEventListener("click", (event) => {
  const tab = event.target.closest("[data-auth-mode]");

  if (tab) {
    authForm(tab.dataset.authMode);
    return;
  }

  const toggle = event.target.closest("[data-password-toggle]");

  if (toggle) {
    const input = toggle.parentElement.querySelector("input");
    const visible = input.type === "text";

    input.type = visible ? "password" : "text";
    toggle.textContent = visible ? "Show" : "Hide";
  }
});

document.addEventListener(
  "submit",
  async (event) => {
    const form = event.target;

    if (form.id !== "creator-form") return;

    event.preventDefault();
    event.stopImmediatePropagation();

    const data = new FormData(form);
    const creatorId = form.dataset.id;
    const button = form.querySelector('[type="submit"]');

    for (const key of ["avatarFile", "coverFile"]) {
      if (!data.get(key)?.size) {
        data.delete(key);
      }
    }

    button.disabled = true;
    button.textContent = "Saving...";

    try {
      await request(creatorId ? `/admin/creators/${creatorId}` : "/admin/creators", {
        method: creatorId ? "PATCH" : "POST",
        body: data,
      });

      await store.hydrate();

      closeModal();
      render();

      if (store.get().offline) {
        toast("Creator saved. Refresh the page to reload data.", "error");
      } else {
        toast("✓ Creator saved successfully");
      }
    } catch (error) {
      toast(error.message, "error");
    } finally {
      button.disabled = false;
      button.textContent = "Save Creator";
    }
  },
  true,
);

// ==========================================
// ADMIN IMAGE CONTENT MANAGEMENT
// ==========================================

document.addEventListener(
  "click",
  async (event) => {
    const button = event.target.closest("[data-add-image], " + "[data-edit-image], " + "[data-delete-image], " + "[data-toggle-image]");

    if (!button) return;

    event.preventDefault();
    event.stopImmediatePropagation();

    const state = store.get();

    if (state.user.role !== "ADMIN") {
      return toast("Admin access required", "error");
    }

    const data = button.dataset;

    try {
      if (data.addImage !== undefined) {
        imageForm(state);
        return;
      }

      if (data.editImage) {
        const post = (state.adminImages || []).find((p) => p.id === data.editImage);

        if (post) imageForm(state, post);

        return;
      }

      if (data.deleteImage) {
        if (!window.confirm("Delete this image post and all its images?")) return;

        await request(`/admin/images/${data.deleteImage}`, { method: "DELETE" });

        toast("Image post deleted");
      }

      if (data.toggleImage) {
        const post = (state.adminImages || []).find((p) => p.id === data.toggleImage);

        if (!post) return;

        await request(`/admin/images/${post.id}`, {
          method: "PATCH",
          body: {
            status: post.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED",
          },
        });

        toast("Image status updated");
      }

      await store.hydrate();
      render();
    } catch (error) {
      toast(error.message, "error");
    }
  },
  true,
);

// Image file validation and selected file list

document.addEventListener("change", (event) => {
  const input = event.target;

  if (!input.matches("#image-post-form input[name='images']")) return;

  const files = Array.from(input.files);

  const output = document.querySelector("#image-file-list");

  if (files.length > 20 || files.some((file) => file.size > 10 * 1024 * 1024)) {
    input.value = "";

    if (output) output.textContent = "";

    toast("Maximum 20 images, 10 MB each.", "error");

    return;
  }

  if (!output) return;

  output.replaceChildren();

  files.forEach((file) => {
    const item = document.createElement("div");

    item.className = "meta";

    item.textContent = `${file.name} — ` + `${(file.size / 1024 / 1024).toFixed(2)} MB`;

    output.appendChild(item);
  });
});

// Create or update image post

document.addEventListener(
  "submit",
  async (event) => {
    const form = event.target;

    if (form.id !== "image-post-form") return;

    event.preventDefault();
    event.stopImmediatePropagation();

    const postId = form.dataset.id;
    const formData = new FormData(form);

    if (form.dataset.albumId) {
      formData.set("creatorId", form.dataset.albumCreator);
      formData.set("visibility", "FREE");
      formData.set("status", "DRAFT");
    }

    const button = form.querySelector('button[type="submit"]');

    const oldText = button.textContent;

    button.disabled = true;
    button.textContent = "Saving content...";

    try {
      if (postId) {
        await request(`/admin/images/${postId}`, {
          method: "PATCH",
          body: Object.fromEntries(formData),
        });
      } else {
        const files = formData.getAll("images");

        if (!files.length || files.length > 20 || files.some((file) => !file.size || file.size > 10 * 1024 * 1024)) {
          throw new Error("Select 1–20 images, maximum 10 MB each.");
        }

        const created = await request("/admin/images", {
          method: "POST",
          body: formData,
        });

        await attachAlbumMedia(form, "IMAGE", created.id);
      }

      await store.hydrate();

      closeModal();
      render();

      toast("Image post saved successfully");
    } catch (error) {
      toast(error.message, "error");
    } finally {
      button.disabled = false;
      button.textContent = oldText;
    }
  },
  true,
);

document.addEventListener(
  "change",
  (event) => {
    const input = event.target;

    if (!input.matches('#video-form input[name="videoFile"]')) return;

    const file = input.files?.[0];

    if (!file) return;

    const MAX_VIDEO_SIZE = 80 * 1024 * 1024;

    if (file.size >= MAX_VIDEO_SIZE) {
      input.value = "";

      toast("Video file must be less than 80 MB.", "error");
    }
  },
  true,
);
// ==========================================
// IMAGE LIGHTBOX INITIALIZATION
// ==========================================

initLightbox();

// ALBUM MANAGEMENT

document.addEventListener(
  "click",
  async (event) => {
    const button = event.target.closest("[data-add-album], " + "[data-edit-album], " + "[data-delete-album]");

    if (!button) return;

    event.preventDefault();
    event.stopImmediatePropagation();

    const state = store.get();

    if (state.user.role !== "ADMIN") {
      return toast("Admin access required", "error");
    }

    const creatorId = button.dataset.addAlbum || button.dataset.albumCreator;

    const creator = state.creators.find((c) => c.id === creatorId);

    if (!creator) {
      return toast("Model not found", "error");
    }

    const albums = state.creatorAlbums?.[creatorId] || [];

    try {
      if (button.dataset.addAlbum) {
        return albumForm(state, creator);
      }

      if (button.dataset.editAlbum) {
        const album = albums.find((a) => a.id === button.dataset.editAlbum);

        if (album) albumForm(state, creator, album);

        return;
      }

      if (button.dataset.deleteAlbum) {
        const confirmed = window.confirm("Delete album? Its media will return to its original visibility.");

        if (!confirmed) return;

        button.disabled = true;

        await request(`/admin/creators/${creatorId}/albums/${button.dataset.deleteAlbum}`, { method: "DELETE" });

        await store.hydrate();
        render();

        toast("Album deleted successfully");
      }
    } catch (error) {
      toast(error.message, "error");
    } finally {
      button.disabled = false;
    }
  },
  true,
);

document.addEventListener(
  "submit",
  async (event) => {
    const form = event.target;

    if (form.id !== "album-form") return;

    event.preventDefault();
    event.stopImmediatePropagation();

    const data = new FormData(form);

    const creatorId = form.dataset.creator;
    const albumId = form.dataset.id;

    const button = form.querySelector('button[type="submit"]');

    const payload = {
      title: data.get("title"),
      description: data.get("description"),
      accessType: data.get("accessType"),
      priceMinor: Math.round(Number(data.get("price") || 0) * 100),
      status: data.get("status"),
      imagePostIds: data.getAll("imagePostIds"),
      videoIds: data.getAll("videoIds"),
    };

    button.disabled = true;
    button.textContent = "Saving Album...";

    try {
      const cover = data.get("cover");

      if (cover?.size > 10 * 1024 * 1024) {
        throw new Error("Cover image must be maximum 10 MB.");
      }

      const saved = await request(`/admin/creators/${creatorId}/albums` + (albumId ? `/${albumId}` : ""), {
        method: albumId ? "PATCH" : "POST",
        body: payload,
      });

      let coverFailed = false;

      if (cover?.size) {
        const coverData = new FormData();

        coverData.append("cover", cover);

        try {
          await request(`/admin/creators/${creatorId}/albums/${saved.id || albumId}/cover`, {
            method: "POST",
            body: coverData,
          });
        } catch (error) {
          coverFailed = true;
        }
      }

      await store.hydrate();

      closeModal();

      go("creator", {
        id: creatorId,
        tab: "albums",
      });

      render();

      if (coverFailed) {
        toast("Album saved. Cover upload failed. Retry from album card.", "error");
      } else {
        toast("Album saved successfully.");
      }
    } catch (error) {
      toast(error.message, "error");
    } finally {
      button.disabled = false;
      button.textContent = "Save Album";
    }
  },
  true,
);

async function attachAlbumMedia(form, mediaType, mediaId) {
  if (!form.dataset.albumId) return;

  await request(`/admin/creators/${form.dataset.albumCreator}/albums/${form.dataset.albumId}/media`, {
    method: "POST",
    body: {
      mediaType,
      mediaId,
    },
  });
}

document.addEventListener(
  "click",
  (event) => {
    const button = event.target.closest("[data-album-cover], [data-album-add-images], [data-album-add-video]");

    if (!button) return;

    event.preventDefault();
    event.stopImmediatePropagation();

    const state = store.get();

    if (state.user.role !== "ADMIN") return;

    const creatorId = button.dataset.albumCreator;

    const albumId = button.dataset.albumCover || button.dataset.albumAddImages || button.dataset.albumAddVideo;

    const album = state.creatorAlbums?.[creatorId]?.find((a) => a.id === albumId);

    if (!album) {
      return toast("Album not found", "error");
    }

    if (button.dataset.albumCover) {
      return openModal(
        "Upload Album Cover",
        `
          <form id="album-cover-form"
                data-album-id="${albumId}"
                data-creator-id="${creatorId}"
                class="form-grid">

            <div class="field full">
              <label>Cover Image</label>

              <input type="file"
                     name="cover"
                     required
                     accept="image/jpeg,image/png,image/webp">

              <small>Maximum 10 MB</small>
            </div>

            <button type="submit" class="btn btn-primary">
              Upload Cover
            </button>

          </form>
        `,
      );
    }

    const isImage = Boolean(button.dataset.albumAddImages);

    if (isImage) {
      imageForm(state);
    } else {
      videoForm(state);
    }

    const form = document.querySelector(isImage ? "#image-post-form" : "#video-form");

    if (!form) return;

    form.dataset.albumId = albumId;
    form.dataset.albumCreator = creatorId;

    form.elements.creatorId.value = creatorId;
    form.elements.creatorId.disabled = true;

    form.elements.visibility.value = "FREE";
    form.elements.visibility.disabled = true;

    form.elements.status.value = "DRAFT";
    form.elements.status.disabled = true;

    if (!isImage && album.accessType !== "FREE") {
      const source = form.elements.sourceType;

      source.value = "CLOUD_UPLOAD";

      for (const option of source.options) {
        option.disabled = option.value !== "CLOUD_UPLOAD";
      }

      source.dispatchEvent(new Event("change", { bubbles: true }));
    }

    const note = document.createElement("p");

    note.className = "field full";
    note.textContent = "Uploading to album: " + album.title + ". Access will follow album settings.";

    form.prepend(note);
  },
  true,
);

// Upload album cover

document.addEventListener(
  "submit",
  async (event) => {
    const form = event.target;

    if (form.id !== "album-cover-form") return;

    event.preventDefault();
    event.stopImmediatePropagation();

    const button = form.querySelector("button");

    button.disabled = true;

    try {
      const data = new FormData(form);

      const file = data.get("cover");

      if (!file?.size || file.size > 10 * 1024 * 1024) {
        throw new Error("Cover must be maximum 10 MB.");
      }

      await request(`/admin/creators/${form.dataset.creatorId}/albums/${form.dataset.albumId}/cover`, {
        method: "POST",
        body: data,
      });

      await store.hydrate();

      closeModal();
      render();

      toast("Album cover uploaded successfully");
    } catch (error) {
      toast(error.message, "error");
    } finally {
      button.disabled = false;
    }
  },
  true,
);

document.addEventListener(
  "click",
  async (event) => {
    const button = event.target.closest("[data-signout]");

    if (!button) return;

    event.preventDefault();
    event.stopImmediatePropagation();

    button.disabled = true;

    const oldText = button.textContent;

    button.textContent = "Signing out...";

    try {
      await auth.logout();

      setCsrfToken("");

      window.location.hash = "#home";

      window.location.reload();
    } catch (error) {
      toast(error.message, "error");

      button.disabled = false;

      button.textContent = oldText;
    }
  },
  true,
);

document.addEventListener(
  "submit",

  async (event) => {
    const form = event.target;

    if (form.id !== "homepage-hero-form") return;

    event.preventDefault();
    event.stopImmediatePropagation();

    if (getState().user.role !== "ADMIN") {
      return toast("Access denied.", "error");
    }

    const button = form.querySelector('button[type="submit"]');

    button.disabled = true;
    button.textContent = "Saving...";

    try {
      const data = new FormData(form);

      const image = data.get("image");

      if (image?.size > 10 * 1024 * 1024) {
        throw new Error("Banner must be maximum 10 MB.");
      }

      const saved = await request("/admin/homepage/hero", {
        method: "PUT",
        body: data,
      });

      getState().homeHero = saved;
      getState().homeHeroLoaded = true;

      render();

      toast("Homepage updated successfully.");
    } catch (error) {
      toast(error.message, "error");
    } finally {
      button.disabled = false;
      button.textContent = "Save Homepage";
    }
  },

  true,
);

document.addEventListener(
  "change",

  (event) => {
    if (event.target.id !== "profile-avatar-file") {
      return;
    }

    const file = event.target.files[0];

    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      event.target.value = "";

      return toast("Image must be maximum 10 MB.", "error");
    }

    const preview = document.querySelector("#profile-avatar-preview");

    if (!preview) return;

    const reader = new FileReader();

    reader.onload = () => {
      preview.src = reader.result;
    };

    reader.readAsDataURL(file);
  },
);
function openCreatorDeleteModal(creator) {
  if (getState().user.role !== "ADMIN") {
    return toast("Admin access required", "error");
  }

  openModal(
    "Delete Creator?",
    `
      <div class="delete-dialog">

        <div class="delete-warning-icon">
          !
        </div>

        <h3>${escapeHtml(creator.name)}</h3>

        <p>
          This creator and associated content
          will be permanently deleted.
        </p>

        <ul class="delete-impact-list">
          <li>Creator profile and cover image</li>
          <li>All associated albums</li>
          <li>All image posts and videos</li>
          <li>Followers and video history</li>
          <li>Associated managed storage files</li>
        </ul>

        <div class="delete-warning-box">
          This action cannot be undone.
          Active memberships and purchased albums
          must be resolved before deletion.
        </div>

        <form id="creator-delete-form"
              data-id="${escapeHtml(creator.id)}">

          <label>Type DELETE to confirm</label>

          <input
            name="confirmation"
            placeholder="DELETE"
            autocomplete="off"
            pattern="DELETE"
            required
          >

          <div class="delete-dialog-actions">

            <button type="button"
                    class="btn"
                    data-close>
              Cancel
            </button>

            <button type="submit"
                    class="btn delete-permanent-btn">
              Delete Permanently
            </button>

          </div>

        </form>

      </div>
    `,
  );
}

document.addEventListener(
  "submit",
  async (event) => {
    const form = event.target;

    if (form.id !== "creator-delete-form") return;

    event.preventDefault();
    event.stopImmediatePropagation();

    if (getState().user.role !== "ADMIN") {
      return toast("Admin access required", "error");
    }

    const confirmation = form.elements.confirmation.value.trim();

    if (confirmation !== "DELETE") {
      return toast("Type DELETE to confirm", "error");
    }

    const button = form.querySelector('button[type="submit"]');

    button.disabled = true;
    button.textContent = "Deleting...";

    try {
      const result = await request(`/admin/creators/${form.dataset.id}`, {
        method: "DELETE",
        body: { confirmation },
      });

      closeModal();

      await store.hydrate();

      render();

      toast(`Creator deleted. Storage cleanup scheduled.`);
    } catch (error) {
      toast(error.message, "error");
    } finally {
      button.disabled = false;
      button.textContent = "Delete Permanently";
    }
  },
  true,
);

document.addEventListener(
  "click",
  async (event) => {
    const button = event.target.closest("[data-confirm]");

    if (!button) return;

    const [action, id] = button.dataset.confirm.split("|");

    if (action !== "deleteVideo") return;

    event.preventDefault();
    event.stopImmediatePropagation();

    if (getState().user.role !== "ADMIN") {
      return toast("Admin access required", "error");
    }

    button.disabled = true;

    try {
      await request(`/creator/videos/${id}`, {
        method: "DELETE",
      });

      closeModal();

      await store.hydrate();

      render();

      toast("Video deleted successfully");
    } catch (error) {
      toast(error.message, "error");
    } finally {
      button.disabled = false;
    }
  },
  true,
);
