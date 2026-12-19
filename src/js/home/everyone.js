// Everyone: arms the gift reveal and the light -> dim shift. Markup is the
// final state, so with no JS or reduced motion the whole scene is shown.
const root = document.getElementById("everyone");
if (root) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const link = root.querySelector("[data-gift-open]");
  const getP = () => parseFloat(root.style.getPropertyValue("--p"));

  function dusk() {
    const p = getP();
    if (!Number.isNaN(p)) root.classList.toggle("is-dusk", p > 0.45);
  }

  function arm() {
    root.classList.toggle("is-armed", !reduce.matches);
    root.classList.toggle("is-claimed", reduce.matches);
    link?.setAttribute("aria-expanded", String(reduce.matches));
    if (!reduce.matches) dusk();
    else root.classList.add("is-dusk");
  }
  const reveal = () => {
    root.classList.add("is-claimed");
    link?.setAttribute("aria-expanded", "true");
  };
  link?.addEventListener("click", reveal);

  // Open the gift on its own once, a moment after the thread comes into view.
  let timer;
  new MutationObserver(() => {
    if (!root.classList.contains("is-armed")) return;
    if (root.classList.contains("is-inview") && !root.classList.contains("is-claimed")) timer ||= setTimeout(reveal, 1200);
    else if (!root.classList.contains("is-inview")) timer = clearTimeout(timer);
  }).observe(root, { attributes: true, attributeFilter: ["class"] });
  new MutationObserver(() => root.classList.contains("is-armed") && dusk()).observe(root, { attributes: true, attributeFilter: ["style"] });
  reduce.addEventListener("change", arm);
  arm();
}
