// Managed: plays the five set-up steps once when the section is in view, with a
// Replay button. Markup is step 5 (the finished state), so reduced motion and
// no-JS show everything. --step drives every layer in CSS.
const root = document.getElementById("managed");
if (root) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const replay = root.querySelector("[data-replay]");
  const STEP_MS = 2400;
  let step = 5;
  let timer = 0;
  let started = false;

  const set = (n) => {
    step = n;
    root.style.setProperty("--step", n);
  };
  const stop = () => {
    clearTimeout(timer);
    timer = 0;
  };
  function run(from) {
    stop();
    set(from);
    if (from >= 5) return;
    timer = setTimeout(() => run(from + 1), STEP_MS);
  }

  function arm() {
    stop();
    if (replay) replay.hidden = reduce.matches;
    if (reduce.matches) {
      root.style.removeProperty("--step");
      started = false;
      return;
    }
    set(started ? step : 1);
    if (started) run(step);
  }

  new MutationObserver(() => {
    if (reduce.matches) return;
    const inview = root.classList.contains("is-inview");
    if (inview && !started) {
      started = true;
      run(1);
    } else if (!inview) stop();
    else if (step < 5 && !timer) run(step);
  }).observe(root, { attributes: true, attributeFilter: ["class"] });

  replay?.addEventListener("click", () => {
    started = true;
    run(1);
  });
  reduce.addEventListener("change", arm);
  arm();
}
