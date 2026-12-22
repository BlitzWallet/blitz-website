// Sections 1-2. Measures Sam Rivera's avatar in the send demo so the blue hero
// can collapse exactly onto it (CSS reads --t/--r/--b/--l/--rad and site.js's
// --p), sets the state classes the CSS keys on, and plays the demo on landing.
(() => {
  const hero = document.getElementById("hero");
  if (!hero) return;
  const $ = (s) => hero.querySelector(s);
  const stage = $(".hero__stage");
  const video = $(".hero__video");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  // Static layout: reduced motion, or too short for the sticky stage (hero.css).
  const still = matchMedia("(prefers-reduced-motion: reduce), (max-height: 599px)");
  const p = () => parseFloat(hero.style.getPropertyValue("--p")) || 0;

  // The SR avatar on the demo's first frame, in video pixels (780x1688).
  const VW = 780, VH = 1688, CX = 111.5, CY = 633, R = 40;

  function update() {
    if (still.matches) return;
    const landed = p() >= 0.5;
    hero.classList.toggle("is-landed", landed);
    hero.classList.toggle("is-full", p() < 0.05);
    hero.classList.toggle("is-pinned", p() < 1);
    if (landed) hero.classList.add("is-m1");
    if (!video) return;
    if (landed) {
      if (video.paused && !video.ended) video.play().catch(() => {});
    } else if (video.currentTime) {
      // Rewind so the blue lands on the avatar again next time.
      video.pause();
      video.currentTime = 0;
    }
  }

  // The avatar's rect relative to the sticky stage (video is object-fit: cover).
  function measure() {
    if (!stage || !video) return;
    const s = stage.getBoundingClientRect();
    const v = video.getBoundingClientRect();
    const k = Math.max(v.width / VW, v.height / VH);
    const x = v.left + (v.width - VW * k) / 2 + CX * k;
    const y = v.top + (v.height - VH * k) / 2 + CY * k;
    const r = R * k;
    const set = (n, val) => stage.style.setProperty(n, val.toFixed(2) + "px");
    set("--t", y - r - s.top);
    set("--l", x - r - s.left);
    set("--r", s.right - (x + r));
    set("--b", s.bottom - (y + r));
    set("--rad", r);
  }

  // Keyboard: focusing something the blue hides scrolls to where it shows.
  const heroTop = () => hero.getBoundingClientRect().top + scrollY;
  const to = (f) => heroTop() + f * (hero.offsetHeight - stage.offsetHeight);
  $(".hero__m1")?.addEventListener("focusin", () => {
    if (!still.matches && p() < 0.5) scrollTo({ top: to(0.66), behavior: "instant" });
  });
  $(".hero__actions")?.addEventListener("focusin", () => {
    if (!still.matches && p() > 0.2) scrollTo({ top: heroTop(), behavior: "instant" });
  });

  const syncControls = () => video && (video.controls = reduce.matches);
  new MutationObserver(update).observe(hero, { attributes: true, attributeFilter: ["style"] });
  // The video too: it resizes when late fonts rewrap the heading above it.
  const sizes = new ResizeObserver(measure);
  for (const el of [stage, video]) if (el) sizes.observe(el);
  still.addEventListener("change", () => {
    measure();
    syncControls();
  });
  // Short screens have no landing moment, so play when the phone is seen.
  if (video)
    new IntersectionObserver(
      ([e]) => {
        if (still.matches && !reduce.matches && e.isIntersecting && !video.ended) video.play().catch(() => {});
      },
      { threshold: 0.5 },
    ).observe(video);
  syncControls();
  measure();
  update();
})();
