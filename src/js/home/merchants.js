// Merchants: pins pop in, the café card opens, Pay plays the payment. Markup is
// the final state (card open, paid); this arms the replay for motion-ok visitors.
const root = document.getElementById("merchants");
if (root) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const live = root.querySelector("[data-live]");
  const pin = root.querySelector("[data-open]");
  const timers = [];
  let touched = false;
  let ran = false;

  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const open = (on) => {
    root.classList.toggle("is-open", on);
    pin?.setAttribute("aria-expanded", String(on));
  };
  function pay() {
    root.classList.add("is-paid");
    if (live) live.textContent = "Paid Corner Café ₿5,000";
  }
  function unpay() {
    root.classList.remove("is-paid");
    if (live) live.textContent = "";
  }

  root.querySelector("[data-pay]")?.addEventListener("click", () => {
    touched = true;
    pay();
  });
  root.querySelector("[data-again]")?.addEventListener("click", () => {
    touched = true;
    unpay();
  });
  pin?.addEventListener("click", () => {
    touched = true;
    open(!root.classList.contains("is-open"));
  });

  function arm() {
    const on = !reduce.matches;
    root.classList.toggle("is-armed", on);
    if (!on) {
      open(true);
      pay();
      return;
    }
    if (!ran) {
      open(false);
      unpay();
    }
  }

  // First time in view: pins pop, the card opens, then the payment plays unless
  // the visitor got there first.
  new MutationObserver(() => {
    if (ran || !root.classList.contains("is-armed") || !root.classList.contains("is-inview")) return;
    ran = true;
    later(() => !touched && open(true), 900);
    later(() => !touched && pay(), 2800);
  }).observe(root, { attributes: true, attributeFilter: ["class"] });

  reduce.addEventListener("change", arm);
  arm();
}
