import { setTheme } from "/src/js/site.js";

const control = document.querySelector("[data-theme-control]");
if (control) {
  const radios = [...control.querySelectorAll('input[name="blitz-theme"]')];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const sync = () => {
    const t = document.documentElement.dataset.theme || "light";
    radios.forEach((r) => (r.checked = r.value === t));
  };
  sync();
  addEventListener("blitz:theme", sync);

  control.addEventListener("change", (e) => {
    const input = e.target.closest("input");
    if (!input) return;
    const root = document.documentElement;
    // Reveal origin: the option's centre (a keyboard change has no pointer, so
    // the same centre is used, which is still inside the control).
    const r = (input.closest("label") || control).getBoundingClientRect();
    root.style.setProperty("--vt-x", `${r.left + r.width / 2}px`);
    root.style.setProperty("--vt-y", `${r.top + r.height / 2}px`);
    if (document.startViewTransition && !reduce.matches) {
      document.startViewTransition(() => setTheme(input.value));
    } else {
      setTheme(input.value);
    }
  });
}
