// Particle dissolve: the page's signature moment. Not a section module.
// Samples `from`, hides it (opacity 0), and pours particles from its box into
// a fixed full-viewport canvas: to `opts.to` if given, else drifting up and
// fading. Resolves when done and removes the canvas; `from` stays hidden so
// the caller decides what appears next. One rAF loop, gated on the owning
// [data-inview] section staying .is-inview.
const reduce = matchMedia("(prefers-reduced-motion: reduce)");

export function particleBudget() {
  if (reduce.matches) return 0;
  if ((navigator.hardwareConcurrency || 8) <= 4 || innerWidth < 600) return 250;
  return 600;
}

const rand = (a, b) => a + Math.random() * (b - a);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export function dissolve(from, opts = {}) {
  const n = particleBudget();
  if (!from || !n) return Promise.resolve();

  const duration = opts.duration ?? 1400;
  const color = opts.color || getComputedStyle(from).color;
  const box = from.getBoundingClientRect();
  const dest = opts.to?.getBoundingClientRect();
  const owner = from.closest("[data-inview]");
  const dpr = Math.min(devicePixelRatio || 1, 2);

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:200";
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.remove();
    return Promise.resolve();
  }
  ctx.scale(dpr, dpr);
  ctx.fillStyle = color;

  // Typed arrays: start, target, start-delay (0..0.35 of the run, a left-to-right sweep), size.
  const sx = new Float32Array(n), sy = new Float32Array(n);
  const tx = new Float32Array(n), ty = new Float32Array(n);
  const bend = new Float32Array(n), delay = new Float32Array(n), size = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const u = Math.random();
    sx[i] = box.left + u * box.width;
    sy[i] = box.top + Math.random() * box.height;
    delay[i] = u * 0.35;
    size[i] = rand(1.5, 3.2);
    bend[i] = rand(-0.18, 0.18);
    if (dest) {
      tx[i] = dest.left + Math.random() * dest.width;
      ty[i] = dest.top + Math.random() * dest.height;
    } else {
      tx[i] = sx[i] + rand(-60, 60);
      ty[i] = sy[i] - rand(60, 200);
    }
  }

  from.style.opacity = "0";

  return new Promise((resolve) => {
    const t0 = performance.now();
    const finish = () => {
      canvas.remove();
      resolve();
    };
    const frame = (now) => {
      if (owner && !owner.classList.contains("is-inview")) return finish();
      const t = (now - t0) / duration;
      if (t >= 1.35) return finish();
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (let i = 0; i < n; i++) {
        const k = Math.min(1, Math.max(0, (t - delay[i]) / 0.65));
        if (k <= 0) {
          // Not yet released: still part of the source shape.
          ctx.globalAlpha = 0.9;
          ctx.fillRect(sx[i], sy[i], size[i], size[i]);
          continue;
        }
        if (k >= 1 && !dest) continue;
        const e = ease(k);
        const dx = tx[i] - sx[i], dy = ty[i] - sy[i];
        // Perpendicular bend gives the stream a curve instead of a straight line.
        const x = sx[i] + dx * e - dy * bend[i] * Math.sin(Math.PI * e);
        const y = sy[i] + dy * e + dx * bend[i] * Math.sin(Math.PI * e);
        ctx.globalAlpha = dest ? 0.9 * (k < 1 ? 1 : Math.max(0, 1 - (t - 1) * 3)) : 0.9 * (1 - e);
        ctx.fillRect(x, y, size[i], size[i]);
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}
