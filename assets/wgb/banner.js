// The front-page banner: backdrop, mahogany desk (its own canvas layer), the white glove (cut-out + animated twinkle)
// and the WHITE GLOVE GAMES lettering, each its own element. The desk mirrors the glove and both lines of lettering
// from where they are right now (see mahogany-desk.js); the glove bobs and lifts under the pointer, the lettering
// drifts with it, and every reflection, shadow and sheen follows without any per-element reflection code.
import { MahoganyDesk, DeskReflections } from "./mahogany-desk.js";

const FONT = '"WGB Display"';
const ASC = 1.069; // hhea ascent / descent of the display face, in em (line-height 1 puts the baseline at (1-(A+D))/2 + A)
const DESC = 0.293;
const BASE_FRAC = (1 - (ASC + DESC)) / 2 + ASC;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function canvasOf(w, h, dpr) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * dpr));
  c.height = Math.max(1, Math.round(h * dpr));
  return c;
}

export function initBanner(root) {
  const stage = root.querySelector(".wgb-stage");
  const canvas = root.querySelector(".wgb-desk");
  const gloveAnchor = root.querySelector(".wgb-glove");
  const gloveMover = root.querySelector(".wgb-glove-mover");
  const gloveImg = gloveMover.querySelector("img");
  const lines = [...root.querySelectorAll(".wgb-line")];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");

  const desk = new MahoganyDesk(canvas);
  const rig = new DeskReflections(desk);

  rig.add({
    name: "glove",
    mover: gloveMover,
    anchor: gloveAnchor,
    key: "glove",
    shadow: true,
    squash: 0.5,
    reach: 150,
    gain: 0.62,
    fan: 0.0006,
    liftFade: 160,
    source(w, h, dpr) {
      const c = canvasOf(w, h, dpr);
      c.getContext("2d").drawImage(gloveImg, 0, 0, c.width, c.height);
      return c;
    },
  });
  const movers = [];
  for (const [i, line] of lines.entries()) {
    const mover = line.querySelector(".wgb-line-mover");
    movers.push(mover);
    rig.add({
      name: `line${i + 1}`,
      mover,
      key: mover.textContent,
      baseFrac: BASE_FRAC,
      // the lettering stands at the back edge of the desk: its mirror plane is just inside the surface
      plane: (_top, surfaceH) => surfaceH * 0.04,
      squash: 0.42,
      reach: 170,
      gain: 0.58,
      fan: 0.0008,
      liftFade: 230,
      source(w, h, dpr) {
        const c = canvasOf(w, h, dpr);
        const x = c.getContext("2d");
        const fs = parseFloat(getComputedStyle(mover).fontSize);
        x.scale(dpr, dpr);
        x.font = `900 ${fs}px ${FONT}`;
        x.textAlign = "center";
        x.textBaseline = "alphabetic";
        const g = x.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "#f7f0e1");
        g.addColorStop(1, "#d9ccb2");
        x.fillStyle = g;
        x.fillText(mover.textContent.trim().toUpperCase(), w / 2, h * BASE_FRAC);
        return c;
      },
    });
  }

  // ---- the pointer, smoothed
  const P = { x: 0, y: 0, over: false, sx: 0, hover: 0, t0: performance.now() };
  root.addEventListener("pointermove", (e) => {
    const r = root.getBoundingClientRect();
    P.x = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
    P.y = e.clientY;
    P.over = true;
    P.cx = e.clientX;
    P.cy = e.clientY;
  });
  root.addEventListener("pointerleave", () => {
    P.over = false;
    P.cx = P.cy = undefined;
  });

  let visible = true;
  new IntersectionObserver((es) => (visible = es.some((e) => e.isIntersecting)), { rootMargin: "80px" }).observe(root);
  new ResizeObserver(() => (rig.dirty = true)).observe(canvas);
  document.fonts?.load(`900 100px ${FONT}`).then(() => {
    for (const it of rig.items) it._skey = "";
    rig.dirty = true;
  });
  gloveImg.addEventListener("load", () => {
    rig.items[0]._skey = "";
    rig.dirty = true;
  });

  let last = performance.now();
  function tick(now) {
    requestAnimationFrame(tick);
    if (!visible) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = (now - P.t0) / 1000;
    const sc = stage.getBoundingClientRect().width / 1280; // design px -> CSS px
    const calm = reduce.matches;
    // pointer smoothing
    const target = P.over ? P.x : 0;
    P.sx += (target - P.sx) * (1 - Math.exp(-dt * 6));
    // is the pointer over the glove? it floats up to meet it
    const gr = gloveAnchor.getBoundingClientRect();
    const over = P.cx !== undefined && P.cx >= gr.left && P.cx <= gr.right && P.cy >= gr.top - 40 && P.cy <= gr.bottom;
    P.hover += ((over && !calm ? 1 : 0) - P.hover) * (1 - Math.exp(-dt * 5));
    const bob = calm ? 0 : Math.sin(t * 1.15) * 5 * sc + Math.sin(t * 0.43 + 1) * 2 * sc;
    const lift = P.hover * 22 * sc;
    gloveMover.style.transform = `translate3d(${(-P.sx * 7 * sc).toFixed(2)}px, ${(-(bob + lift) - 6 * sc).toFixed(2)}px, 0)`;
    // the lettering drifts a little against the glove (parallax), a different amount per line
    movers.forEach((m, i) => {
      const dx = calm ? 0 : P.sx * (6 + i * 7) * sc;
      const dy = calm ? 0 : Math.sin(t * 0.7 + i * 1.3) * (2.5 + i * 1.5) * sc;
      m.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;
    });
    // light and viewer: follow the pointer; otherwise the lamp drifts slowly
    rig.viewerX = 0.5 + P.sx * 0.28;
    rig.lamp = calm ? 0.42 : 0.42 + (P.over ? P.sx * 0.34 : Math.sin(t * 0.22) * 0.12);
    // bounce light from the desk warms the underside of whatever is near it
    const dr = canvas.getBoundingClientRect();
    const gb = gloveMover.getBoundingClientRect();
    const near = (footY) => clamp(1 - (dr.top + desk.surfaceH * 0.04 - footY) / (280 * sc || 1), 0, 1);
    gloveMover.style.setProperty("--bounce", clamp(1 - (gr.bottom - gb.bottom) / (120 * sc || 1), 0, 1).toFixed(3));
    movers.forEach((m, i) => m.style.setProperty("--bounce", (near(m.getBoundingClientRect().top + m.getBoundingClientRect().height * BASE_FRAC) * 0.9).toFixed(3)));
    rig.frame();
  }
  requestAnimationFrame(tick);
  root.__wgb = { desk, rig, gloveMover, movers };
  return root.__wgb;
}
