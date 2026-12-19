const root = document.getElementById("address");
const input = root?.querySelector("[data-address-input]");

if (root && input) {
  const $ = (s) => root.querySelector(s);
  const names = root.querySelectorAll("[data-address-name]");
  const field = $("[data-address-field]");
  const avatar = $("[data-address-avatar] .avatar");
  const qr = $("[data-address-qr]");
  const live = $("[data-address-live]");
  const recv = $("[data-address-recv]");
  const coin = $("[data-address-coin]");
  const coinImg = $("[data-address-coin-img]");
  const tones = ["blue", "rose", "mint", "sand", "lilac"];
  let timer;

  // Decorative only: a hash-seeded 21x21 pattern with three finder squares. Not a real QR.
  function fakeQr(text) {
    let h = 2166136261;
    for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    const rnd = () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0), (h >>> 8) / 16777216);
    const N = 21;
    const finder = (x, y) => {
      for (const [ox, oy] of [[0, 0], [14, 0], [0, 14]]) {
        const dx = x - ox, dy = y - oy;
        if (dx >= -1 && dx <= 7 && dy >= -1 && dy <= 7) {
          if (dx < 0 || dy < 0 || dx > 6 || dy > 6) return 0;
          const ring = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
          return ring === 3 || ring <= 1 ? 1 : 0;
        }
      }
      return null;
    };
    let d = "";
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const f = finder(x, y);
        if (f === 1 || (f === null && rnd() > 0.5)) d += `M${x} ${y}h1v1h-1z`;
      }
    return `<svg viewBox="0 0 21 21" shape-rendering="crispEdges"><path d="${d}" fill="currentColor"/></svg>`;
  }

  function update(e) {
    const clean = input.value.toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 24);
    if (clean !== input.value) input.value = clean;
    field.dataset.value = clean || "yourname";
    const name = clean || "yourname";
    names.forEach((n) => (n.textContent = name));
    const c = name.charCodeAt(0);
    avatar.textContent = name.slice(0, 2).toUpperCase();
    avatar.dataset.tone = tones[c % tones.length];
    qr.innerHTML = fakeQr(`${name}@blitzwalletapp.com`);
    clearTimeout(timer);
    if (e) timer = setTimeout(() => (live.textContent = `Your address: ${name}@blitzwalletapp.com`), 600);
  }

  function setRecv(v) {
    const usd = v === "usd";
    recv.textContent = usd ? "Payments arrive as dollars" : "Payments arrive as Bitcoin";
    coin.style.background = usd ? "var(--coin-usd)" : "var(--coin-btc)";
    coinImg.src = `/src/assets/images/${usd ? "dollarIcon" : "bitcoinIcon"}.png`;
  }

  input.addEventListener("input", update);
  root.querySelectorAll('input[name="address-recv"]').forEach((r) =>
    r.addEventListener("change", () => setRecv(r.value)),
  );
  update();
}
