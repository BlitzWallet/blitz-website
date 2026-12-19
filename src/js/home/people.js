// People (Act I): pins one phone and walks the real send flow beat by beat.
// Markup is already the final state, so every failure path (no JS, reduced
// motion, errors) still shows a complete, stacked story.
import { dissolve, particleBudget } from "./dissolve.js";

const root = document.getElementById("people");
if (root) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const beats = [...root.querySelectorAll(".people__beat")];
  const start = beats.map((b) => parseFloat(b.style.getPropertyValue("--s")) || 0);
  const review = root.querySelector('[data-beat="3"] .app-screen');
  const getP = () => parseFloat(root.style.getPropertyValue("--p")) || 0;

  let armed = false;
  let on = -1;
  let prev = null;

  function sync() {
    const p = getP();
    // The active beat is the last one whose range has started.
    let i = 0;
    while (i + 1 < beats.length && p >= start[i + 1]) i++;
    if (i !== on) {
      beats.forEach((b, k) => {
        b.classList.toggle("is-on", k === i);
        b.classList.toggle("is-past", k < i);
      });
      // Only a smooth scroll from review into success plays the dissolve;
      // landing mid-page (anchor, restore, fast flick) just shows the result.
      const smooth = prev !== null && on === 3 && i === 4 && p - prev < 0.06;
      if (smooth && review && particleBudget() > 0) {
        dissolve(review, { color: "#0375f6", duration: 1100 }).then(() => (review.style.opacity = ""));
      }
      on = i;
    }
    root.classList.toggle("is-requested", p >= start[6] + 0.04);
    prev = p;
  }

  function arm() {
    armed = !reduce.matches;
    root.classList.toggle("is-armed", armed);
    if (!armed) {
      beats.forEach((b) => b.classList.remove("is-on", "is-past"));
      root.classList.remove("is-requested");
      on = -1;
      return;
    }
    prev = null;
    on = -1;
    sync();
  }

  new MutationObserver(() => armed && sync()).observe(root, { attributes: true, attributeFilter: ["style"] });
  reduce.addEventListener("change", arm);
  arm();
}
