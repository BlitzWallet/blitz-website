"use strict";

// Reusable toast: a small pill that drops in from the top.
// Needs /src/components/toast/toast.css. Usage: BlitzToast.show("Copied to clipboard")
window.BlitzToast = (function () {
  let el, timer;
  return {
    show(message, ms = 1800) {
      if (!el) {
        el = document.createElement("div");
        el.className = "blitz-toast";
        el.setAttribute("role", "status");
        el.setAttribute("aria-live", "polite");
        document.body.append(el);
      }
      el.textContent = message;
      // Force a reflow so a toast shown while one is up re-animates.
      el.classList.remove("active");
      void el.offsetWidth;
      el.classList.add("active");
      clearTimeout(timer);
      timer = setTimeout(() => el.classList.remove("active"), ms);
    },
  };
})();
