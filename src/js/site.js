// Site-wide behaviour for Eleventy layout pages: header, menus, download
// bar, theme, and the scroll engine that section components build on.
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/* Header: hide on scroll down, return on scroll up. */
const header = document.querySelector("[data-header]");
let lastY = scrollY;
addEventListener(
  "scroll",
  () => {
    const y = scrollY;
    const open = document.querySelector(".features-panel:popover-open");
    header?.classList.toggle("is-hidden", y > lastY && y > 120 && !open);
    lastY = y;
  },
  { passive: true },
);

/* Safari's bars follow a blue hero until it scrolls away (base.css). Safari
   samples an element's colour once, so swap in a new one to change it. */
let barTint = document.querySelector(".bar-tint");
if (barTint)
  new IntersectionObserver(([e]) => {
    const next = barTint.cloneNode();
    next.classList.toggle("is-past", !e.isIntersecting);
    barTint.replaceWith(next);
    barTint = next;
  }).observe(document.querySelector(".page-hero, .hero__blue"));

/* Features panel: click/tap/keyboard are native (popovertarget); mouse users
   also get hover. Gated on pointerType so touch never takes the hover path. */
const featuresBtn = document.querySelector("[data-features-toggle]");
const featuresPanel = document.getElementById("features-panel");
let hoverTimer;
const hideFeatures = () => {
  clearTimeout(hoverTimer);
  if (featuresPanel?.matches(":popover-open")) featuresPanel.hidePopover();
};
if (featuresBtn && featuresPanel) {
  let openedByHover = false;
  const isOpen = () => featuresPanel.matches(":popover-open");
  for (const el of [featuresBtn, featuresPanel]) {
    el.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse") return;
      clearTimeout(hoverTimer);
      if (isOpen()) return;
      // source keeps Tab order going from the button into the panel.
      featuresPanel.showPopover({ source: featuresBtn });
      openedByHover = true;
    });
    el.addEventListener("pointerleave", (e) => {
      if (e.pointerType !== "mouse") return;
      if (featuresPanel.querySelector(":focus-visible")) return;
      hoverTimer = setTimeout(hideFeatures, 250);
    });
    // Tabbing past the panel closes it.
    el.addEventListener("focusout", ({ relatedTarget: to }) => {
      if (to && to !== featuresBtn && !featuresPanel.contains(to)) hideFeatures();
    });
  }
  featuresBtn.addEventListener("click", (e) => {
    clearTimeout(hoverTimer);
    // Hover already opened it: this click must not toggle it shut.
    if (openedByHover && isOpen()) e.preventDefault();
    openedByHover = false;
  });
  featuresPanel.addEventListener("toggle", (e) =>
    featuresBtn.setAttribute("aria-expanded", String(e.newState === "open")),
  );
}

/* Mobile menu: native modal dialog. */
const sheet = document.getElementById("menu-sheet");
$$("[data-menu-open]").forEach((b) =>
  b.addEventListener("click", () => sheet?.showModal()),
);
$$("[data-menu-close]").forEach((b) =>
  b.addEventListener("click", () => sheet?.close()),
);
sheet?.addEventListener("click", (e) => {
  if (e.target.closest("a")) sheet.close();
});

/* Never leave either menu open across the nav breakpoint or a back-forward
   cache restore. */
matchMedia("(max-width: 960px)").addEventListener("change", (e) =>
  e.matches ? hideFeatures() : sheet?.close(),
);
addEventListener("pagehide", () => {
  hideFeatures();
  sheet?.close();
});

/* Theme: html[data-theme] = light | dim | out. Persisted per visitor. */
export function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem("blitz-theme", theme);
  } catch {}
  dispatchEvent(new CustomEvent("blitz:theme", { detail: theme }));
}

/* In-view flag: [data-inview] gets .is-inview while on screen. Demos use it
   to start and pause themselves. */
const inview = new IntersectionObserver(
  (entries) =>
    entries.forEach((e) => {
      e.target.classList.toggle("is-inview", e.isIntersecting);
      if (e.isIntersecting) e.target.classList.add("was-inview");
    }),
  { rootMargin: "0px 0px -15% 0px" },
);
$$("[data-inview]").forEach((el) => inview.observe(el));

/* Scroll progress: [data-progress] gets --p from 0 to 1.
   "stage" (default): 0 when its top reaches the viewport top, 1 when its
   sticky first child runs out of room. Measured against that child, not
   innerHeight, which jumps mid-scroll as mobile browser bars collapse.
   "through": 0 entering at the bottom, 1 leaving at the top.
   Reduced motion pins --p at 1 so every scene shows its finished state. */
const tracked = new Set();
const progressEls = $$("[data-progress]");
const progressIO = new IntersectionObserver((entries) => {
  if (reduce.matches) return;
  // Measure on entry and exit so a fast scroll never leaves a stale --p.
  entries.forEach((e) => {
    measureEl(e.target);
    e.isIntersecting ? tracked.add(e.target) : tracked.delete(e.target);
  });
});
function measureEl(el) {
  const vh = innerHeight;
  const r = el.getBoundingClientRect();
  const p =
    el.dataset.progress === "through"
      ? (vh - r.top) / (vh + r.height)
      : -r.top / Math.max(1, r.height - el.firstElementChild.offsetHeight);
  el.style.setProperty("--p", Math.min(1, Math.max(0, p)).toFixed(4));
}
function measure() {
  tracked.forEach(measureEl);
}
let ticking = false;
const onScroll = () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    measure();
    ticking = false;
  });
};
function setupProgress() {
  if (reduce.matches) {
    removeEventListener("scroll", onScroll);
    progressEls.forEach((el) => el.style.setProperty("--p", "1"));
    return;
  }
  progressEls.forEach((el) => {
    progressIO.observe(el);
    tracked.add(el);
  });
  measure();
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll, { passive: true });
}
setupProgress();
reduce.addEventListener("change", setupProgress);

/* Mobile download bar: shown once the first [data-getbar-after] scrolls away,
   but not while the header is showing or the footer is on screen. */
const bar = document.querySelector(".get-bar");
const barAfter = document.querySelector("[data-getbar-after]");
const footer = document.querySelector(".site-footer");
if (bar && barAfter) {
  let past = false;
  let atFooter = false;
  const update = () =>
    bar.classList.toggle(
      "is-shown",
      past && !atFooter && !!header?.classList.contains("is-hidden"),
    );
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.target === footer) atFooter = e.isIntersecting;
      else past = !e.isIntersecting && e.boundingClientRect.top < 0;
    }
    update();
  });
  io.observe(barAfter);
  if (footer) io.observe(footer);
  // Registered after the header's scroll handler, so is-hidden is current.
  addEventListener("scroll", update, { passive: true });
}
