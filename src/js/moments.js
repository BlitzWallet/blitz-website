// Panels that show what a feature does ([data-play]) get .is-played once,
// when half seen; CSS runs the motion. A [data-count] number inside counts up
// with it; a <video data-play> plays once. Markup is the finished state, so reduced motion skips all of this.
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const ease = (t) => 1 - Math.pow(1 - t, 4); // close to cubic-bezier(.22,1,.36,1)

  function count(el) {
    const to = Number(el.dataset.count);
    const t0 = performance.now() + 300;
    const step = (t) => {
      const k = Math.min(1, Math.max(0, (t - t0) / 1400));
      el.textContent = "$" + (to * ease(k)).toFixed(2);
      if (k < 1) requestAnimationFrame(step);
    };
    el.textContent = "$0.00";
    requestAnimationFrame(step);
  }

  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        e.target.classList.add("is-played");
        if (e.target.tagName === "VIDEO") e.target.play().catch(() => {});
        e.target.querySelectorAll("[data-count]").forEach(count);
      }),
    { threshold: 0.5 },
  );
  document.querySelectorAll("[data-play]").forEach((el) => {
    el.querySelectorAll("[data-count]").forEach((n) => (n.textContent = "$0.00"));
    io.observe(el);
  });
})();
