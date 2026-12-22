// Section 3. Even / Custom swaps each share; once the panel is seen, the
// friends' payments come in one by one and the meter fills. The markup is the
// finished state, so no JS or reduced motion simply shows everyone paid.
(() => {
  const bill = document.querySelector(".bill");
  if (!bill) return;
  const rows = [...bill.querySelectorAll(".bill__row")];
  const friends = rows.filter((r) => !r.classList.contains("bill__row--you"));
  const fill = bill.querySelector(".bill__meter i");
  const collected = bill.querySelector("[data-collected]");
  const amt = (r) => Number(r.querySelector(".bill__amt").dataset[bill.dataset.mode]);
  const usd = (n) => "$" + n.toFixed(2);

  function paint() {
    const paid = rows.filter((r) => r === rows[0] || r.classList.contains("is-paid")).reduce((n, r) => n + amt(r), 0);
    fill.style.setProperty("--f", paid / 96);
    collected.textContent = usd(paid);
  }

  bill.querySelectorAll("[data-split-mode]").forEach((btn, _, all) =>
    btn.addEventListener("click", () => {
      if (bill.dataset.mode === btn.dataset.splitMode) return;
      all.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      bill.classList.add("is-switching");
      setTimeout(() => {
        bill.dataset.mode = btn.dataset.splitMode;
        rows.forEach((r) => (r.querySelector(".bill__amt").textContent = usd(amt(r))));
        paint();
        bill.classList.remove("is-switching");
      }, 160);
    }),
  );

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  friends.forEach((r) => r.classList.remove("is-paid"));
  paint();
  new IntersectionObserver(
    ([e], io) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      friends.forEach((r, i) =>
        setTimeout(() => {
          r.classList.add("is-paid");
          paint();
        }, 1100 + i * 650),
      );
    },
    { threshold: 0.5 },
  ).observe(bill.querySelector(".bill__rows"));
})();
