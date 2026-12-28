let activeImages = [];
let activeIndex = 0;
let activeTitle = "";
let lightbox = null;
let previousFocus = null;
let previousOverflow = "";
let touchStartX = 0;
let touchStartY = 0;

function createLightbox() {
  if (lightbox) return lightbox;

  lightbox = document.createElement("div");

  lightbox.id = "image-lightbox";
  lightbox.className = "image-lightbox";
  lightbox.hidden = true;

  lightbox.setAttribute("role", "dialog");
  lightbox.setAttribute("aria-modal", "true");
  lightbox.setAttribute("aria-label", "Image viewer");

  lightbox.innerHTML = `

    <div class="lightbox-header">

      <div class="lightbox-heading">

        <strong id="lightbox-title"></strong>

        <span id="lightbox-counter"></span>

      </div>

      <button
        type="button"
        class="lightbox-close"
        aria-label="Close image viewer">

        &times;

      </button>

    </div>

    <div class="lightbox-stage">

      <button
        type="button"
        class="lightbox-arrow lightbox-prev"
        aria-label="Previous image">

        &#10094;

      </button>

      <img
        id="lightbox-image"
        alt="Gallery image"
        draggable="false">

      <button
        type="button"
        class="lightbox-arrow lightbox-next"
        aria-label="Next image">

        &#10095;

      </button>

    </div>

    <div
      id="lightbox-thumbnails"
      class="lightbox-thumbnails">
    </div>

  `;

  document.body.appendChild(lightbox);

  lightbox.querySelector(".lightbox-close").addEventListener("click", closeLightbox);

  lightbox.querySelector(".lightbox-prev").addEventListener("click", () => changeImage(-1));

  lightbox.querySelector(".lightbox-next").addEventListener("click", () => changeImage(1));

  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox || event.target.classList.contains("lightbox-stage")) {
      closeLightbox();
    }
  });

  const stage = lightbox.querySelector(".lightbox-stage");

  stage.addEventListener(
    "touchstart",
    (event) => {
      if (event.touches.length !== 1) return;

      touchStartX = event.touches[0].clientX;
      touchStartY = event.touches[0].clientY;
    },
    { passive: true },
  );

  stage.addEventListener(
    "touchend",
    (event) => {
      if (!event.changedTouches.length) return;

      const differenceX = touchStartX - event.changedTouches[0].clientX;

      const differenceY = touchStartY - event.changedTouches[0].clientY;

      if (Math.abs(differenceX) > 60 && Math.abs(differenceX) > Math.abs(differenceY)) {
        changeImage(differenceX > 0 ? 1 : -1);
      }
    },
    { passive: true },
  );

  return lightbox;
}

function renderImage() {
  if (!lightbox || !activeImages.length) return;

  const image = lightbox.querySelector("#lightbox-image");

  image.src = activeImages[activeIndex];

  image.alt = `${activeTitle} — Image ${activeIndex + 1}`;

  lightbox.querySelector("#lightbox-title").textContent = activeTitle;

  lightbox.querySelector("#lightbox-counter").textContent = `${activeIndex + 1} / ${activeImages.length}`;

  lightbox.querySelector(".lightbox-prev").hidden = activeImages.length <= 1;

  lightbox.querySelector(".lightbox-next").hidden = activeImages.length <= 1;

  const thumbnails = lightbox.querySelector("#lightbox-thumbnails");

  thumbnails.replaceChildren();

  thumbnails.hidden = activeImages.length <= 1;

  activeImages.forEach((url, index) => {
    const button = document.createElement("button");

    button.type = "button";

    button.className = "lightbox-thumbnail" + (index === activeIndex ? " active" : "");

    button.setAttribute("aria-label", `View image ${index + 1}`);

    button.setAttribute("aria-current", index === activeIndex ? "true" : "false");

    const thumbnail = document.createElement("img");

    thumbnail.src = url;
    thumbnail.alt = `Image ${index + 1}`;
    thumbnail.loading = "lazy";

    button.appendChild(thumbnail);

    button.addEventListener("click", () => {
      activeIndex = index;

      renderImage();

      thumbnails.children[index]?.focus();
    });

    thumbnails.appendChild(button);
  });
}

function changeImage(direction) {
  if (activeImages.length <= 1) return;

  activeIndex = (activeIndex + direction + activeImages.length) % activeImages.length;

  renderImage();
}

export function openLightbox(images, startIndex = 0, title = "Image Gallery") {
  if (!Array.isArray(images) || !images.length) return;

  const viewer = createLightbox();

  activeImages = images;

  activeIndex = Math.max(0, Math.min(startIndex, images.length - 1));

  activeTitle = title;

  previousFocus = document.activeElement;

  previousOverflow = document.body.style.overflow;

  viewer.hidden = false;

  document.body.style.overflow = "hidden";

  renderImage();

  viewer.querySelector(".lightbox-close").focus();
}

export function closeLightbox() {
  if (!lightbox || lightbox.hidden) return;

  lightbox.hidden = true;

  lightbox.querySelector("#lightbox-image").removeAttribute("src");

  lightbox.querySelector("#lightbox-thumbnails").replaceChildren();

  document.body.style.overflow = previousOverflow;

  activeImages = [];
  activeIndex = 0;

  previousFocus?.focus();
}

let initialized = false;

export function initLightbox() {
  if (initialized) return;

  initialized = true;

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-lightbox-image]");

    if (!trigger) return;

    const gallery = trigger.closest("[data-lightbox-gallery]");

    if (!gallery) return;

    event.preventDefault();

    const items = Array.from(gallery.querySelectorAll("[data-lightbox-image]"));

    const images = items.map((item) => item.getAttribute("href"));

    const index = items.indexOf(trigger);

    openLightbox(images, index, gallery.dataset.galleryTitle || "Image Gallery");
  });

  document.addEventListener("keydown", (event) => {
    if (!lightbox || lightbox.hidden) return;

    if (event.key === "Escape") {
      event.preventDefault();
      closeLightbox();
    }

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      changeImage(-1);
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();
      changeImage(1);
    }

    if (event.key === "Tab") {
      const buttons = Array.from(lightbox.querySelectorAll("button")).filter((button) => !button.hidden);

      const first = buttons[0];
      const last = buttons[buttons.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
  });

  window.addEventListener("hashchange", closeLightbox);
}
