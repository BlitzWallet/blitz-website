// Get: QR code, the blue panel that returns on scroll, and the composer that
// resolves to "your turn". Markup is the finished state (blue, resolved).
const box = document.querySelector("[data-qr]");
if (box && window.QRCode && !box.firstChild) {
  new window.QRCode(box, {
    text: box.dataset.qr,
    width: 512,
    height: 512,
    colorDark: "#15161A",
    colorLight: "#ffffff",
    correctLevel: window.QRCode.CorrectLevel?.M,
  });
}

const root = document.getElementById("get");
if (root) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const panel = root.querySelector(".get__panel");
  const memo = root.querySelector("[data-memo]");
  const words = memo?.textContent ?? "";
  let typed = false;

  // Blue comes back once the section is well into view.
  const sync = () => {
    if (reduce.matches) return panel?.classList.add("plate-blue");
    const p = parseFloat(root.style.getPropertyValue("--p"));
    if (!Number.isNaN(p)) panel?.classList.toggle("plate-blue", p > 0.35);
  };
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ["style"] });

  // "Pay ___ for ___" resolves to the memo, once.
  new MutationObserver(() => {
    if (typed || reduce.matches || !memo || !root.classList.contains("is-inview")) return;
    typed = true;
    memo.textContent = "___";
    let i = 0;
    const next = () => {
      memo.textContent = words.slice(0, ++i);
      if (i < words.length) setTimeout(next, 80);
    };
    setTimeout(next, 700);
  }).observe(root, { attributes: true, attributeFilter: ["class"] });
  reduce.addEventListener("change", sync);
  sync();
}
