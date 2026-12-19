// Spend and Replace: Bitcoin dips by the café payment, then dollars refill it.
// t runs 0 -> 1: pay .10-.25, refill .35-.80, toast .85. Desktop ties t to
// scroll (--p); mobile plays it once when the section is in view. Markup is the
// finished state (t = 1), so reduced motion and no-JS need nothing from here.
const root = document.getElementById("replace");
if (root) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const desk = matchMedia("(min-width: 961px)");
  const $ = (s) => root.querySelector(s);
  const btc = $("[data-btc]");
  const usd = $("[data-usd]");
  const live = $("[data-live]");
  const deltaBtc = $("[data-delta-btc]");
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const smooth = (x) => x * x * (3 - 2 * x);
  const fmtB = (n) => "₿" + Math.round(n).toLocaleString("en-US");
  const fmtD = (n) => "$" + n.toFixed(2);
  let raf = 0;
  let played = false;
  let announced = false;

  function render(t) {
    const dip = smooth(clamp01((t - 0.1) / 0.15));
    const refill = smooth(clamp01((t - 0.35) / 0.45));
    if (btc) btc.textContent = fmtB(120000 - 5000 * dip + 5000 * refill);
    if (usd) usd.textContent = fmtD(250 - 5 * refill);
    root.classList.toggle("is-pay", dip > 0 && t < 0.85);
    root.classList.toggle("is-refill", refill > 0 && refill < 1);
    root.classList.toggle("is-streaming", refill > 0 && refill < 1);
    if (deltaBtc) deltaBtc.textContent = refill > 0 ? "+₿5,000" : "−₿5,000";
    const done = t >= 0.85;
    root.classList.toggle("is-done", done);
    if (done && !announced && live) {
      announced = true;
      live.textContent = "Bitcoin balance refilled";
    }
    if (!done) announced = false;
  }

  function fromScroll() {
    const p = parseFloat(root.style.getPropertyValue("--p"));
    render(clamp01(((Number.isNaN(p) ? 1 : p) - 0.08) / 0.8));
  }

  function playOnce() {
    cancelAnimationFrame(raf);
    const t0 = performance.now();
    const step = (now) => {
      if (!root.classList.contains("is-inview")) return void (played = false);
      const t = clamp01((now - t0) / 4500);
      render(t);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  const mode = () => (reduce.matches ? "static" : desk.matches ? "scroll" : "once");
  function arm() {
    cancelAnimationFrame(raf);
    const m = mode();
    root.classList.toggle("is-armed", m !== "static");
    played = false;
    if (m === "static") return render(1);
    if (m === "scroll") fromScroll();
    else render(0);
  }

  new MutationObserver(() => {
    const m = mode();
    if (m === "scroll") fromScroll();
    else if (m === "once" && !played && root.classList.contains("is-inview")) {
      played = true;
      playOnce();
    }
  }).observe(root, { attributes: true, attributeFilter: ["style", "class"] });
  for (const q of [reduce, desk]) q.addEventListener("change", arm);
  arm();
}
