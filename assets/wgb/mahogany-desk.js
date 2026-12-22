// White Glove Games: the polished mahogany desk, a reusable canvas layer, and the live reflection rig that mirrors
// page elements in its surface. No dependencies. Everything about a reflection is computed from where the element is
// RIGHT NOW relative to the desk (read from layout every frame): its mirror position and horizontal fan-out, how much
// of it is clipped by the desk, blur and fade with distance from the contact line, how bright the sheen under it is,
// and its contact shadow. Move, bob, hover or resize an element and its reflection follows with no other code.
//
//   const desk = new MahoganyDesk(canvas);              // wood grain, front bevel, specular sheen: its own layer
//   const rig  = new DeskReflections(desk);
//   rig.add({ mover, anchor, plane, source, ... });      // see DeskReflections.add
//   rig.frame();                                         // call from requestAnimationFrame; redraws only on change

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (t) => {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
};
const mix = (a, b, t) => a + (b - a) * t;

// ---- value noise (deterministic) -----------------------------------------------------------------------------
function hash(ix, iy, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x, y, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smooth(x - ix);
  const fy = smooth(y - iy);
  return mix(mix(hash(ix, iy, seed), hash(ix + 1, iy, seed), fx), mix(hash(ix, iy + 1, seed), hash(ix + 1, iy + 1, seed), fx), fy);
}
function fbm(x, y, seed, oct) {
  let a = 0.5;
  let s = 0;
  let f = 1;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise(x * f, y * f, seed + i * 17);
    a *= 0.5;
    f *= 2.03;
  }
  return s;
}

// ---- blurred copies of a bitmap (works everywhere: scale down, scale back up) ---------------------------------------
function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}
function blurred(src, px) {
  if (px <= 0.5) return src;
  const f = Math.max(1, px);
  const w = Math.max(1, Math.round(src.width / f));
  const h = Math.max(1, Math.round(src.height / f));
  const small = makeCanvas(w, h);
  const sc = small.getContext("2d");
  sc.imageSmoothingQuality = "high";
  sc.drawImage(src, 0, 0, w, h);
  const out = makeCanvas(src.width, src.height);
  const oc = out.getContext("2d");
  oc.imageSmoothingQuality = "high";
  oc.drawImage(small, 0, 0, src.width, src.height);
  return out;
}

// ======================================================================================================================
export class MahoganyDesk {
  /**
   * @param {HTMLCanvasElement} canvas  fills its CSS box; the top `surface` fraction is the desk top, then the front bevel, then the front face
   * @param {{surface?: number, bevel?: number, seed?: number}} [opts]
   */
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.surfaceFrac = opts.surface ?? 0.735;
    this.bevelFrac = opts.bevel ?? 0.05;
    this.seed = opts.seed ?? 7;
    this.w = 0;
    this.h = 0;
    this.dpr = 1;
    this.wood = null;
    this.layer = null;
    /** the lamp's reflection on the surface: x in CSS px (set it any time; the next draw uses it) */
    this.lampX = 0;
    this.lampStrength = 1;
  }
  /** CSS px height of the desk top (the part that reflects). */
  get surfaceH() {
    return this.h * this.surfaceFrac;
  }
  /** Re-fit to the canvas's CSS size; regenerates the wood. Returns true when the size changed. */
  resize() {
    const r = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(r.width);
    const h = Math.round(r.height);
    if (!w || !h || (w === this.w && h === this.h && dpr === this.dpr)) return false;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.layer = makeCanvas(this.canvas.width, this.canvas.height);
    this.wood = this.#paintWood();
    this.lampX = this.lampX || w * 0.42;
    return true;
  }

  /** The wood: back-to-front depth gradient, stretched grain, pores, edge vignette, the bevel highlight and the front face. */
  #paintWood() {
    const { w, h, dpr, seed } = this;
    const out = makeCanvas(w * dpr, h * dpr);
    // generate at a lower resolution (the grain is soft), then scale up
    const gw = Math.max(64, Math.round(Math.min(w, 1800) * 0.75));
    const gh = Math.max(32, Math.round(h * 0.75));
    const img = new ImageData(gw, gh);
    const d = img.data;
    const hs = this.surfaceFrac;
    const bev = this.bevelFrac;
    for (let y = 0; y < gh; y++) {
      const v = y / gh;
      for (let x = 0; x < gw; x++) {
        const u = x / gw;
        let r;
        let g;
        let b;
        if (v < hs) {
          // desk top: v0 = 0 at the back edge, 1 at the front edge
          const v0 = v / hs;
          const depth = smooth(v0);
          // long grain streaks along x, a second finer set, and slow colour clouds
          const warp = fbm(u * 6 + 3, v0 * 2.5, seed + 3, 3);
          const g1 = fbm(u * 5, v0 * 38 + warp * 5, seed, 5);
          const g2 = fbm(u * 11 + 9, v0 * 140 + warp * 11, seed + 40, 3);
          const ring = 0.5 + 0.5 * Math.sin((v0 * 52 + warp * 9 + g1 * 4) * 3.1);
          const pore = vnoise(u * gw * 0.9, v0 * gh * 2.2, seed + 80);
          const grain = 0.58 * g1 + 0.22 * ring + 0.14 * g2 + 0.06 * pore;
          const cloud = fbm(u * 2.2 + 11, v0 * 1.4, seed + 5, 3);
          // mahogany: near-black at the back, deep red-brown, warmer toward the front
          let br = mix(14, 74, depth) * (0.74 + 0.5 * grain) * (0.9 + 0.2 * cloud);
          let bg = mix(5, 26, depth) * (0.66 + 0.7 * grain) * (0.9 + 0.2 * cloud);
          let bb = mix(4, 14, depth) * (0.6 + 0.8 * grain);
          // the sides fall off
          const edge = 1 - 0.38 * Math.pow(Math.abs(u - 0.5) * 2, 2.4);
          r = br * edge;
          g = bg * edge;
          b = bb * edge;
        } else if (v < hs + bev) {
          // the rounded front edge catches light: bright at the top of the bevel, dark below
          const k = (v - hs) / bev;
          const lit = Math.pow(1 - k, 2.2);
          const wob = 0.85 + 0.3 * fbm(u * 8, v * 40, seed + 9, 3);
          r = mix(56, 240, lit) * wob;
          g = mix(22, 150, lit) * wob;
          b = mix(12, 105, lit) * wob;
        } else {
          // the front face: fine vertical-ish grain, darker toward the floor
          const k = (v - hs - bev) / (1 - hs - bev);
          const gr = fbm(u * 24, v * 20, seed + 13, 4);
          const base = mix(46, 8, Math.pow(k, 0.8));
          r = base * (0.72 + 0.56 * gr);
          g = base * 0.36 * (0.7 + 0.6 * gr);
          b = base * 0.2 * (0.7 + 0.6 * gr);
        }
        const i = (y * gw + x) * 4;
        d[i] = r;
        d[i + 1] = g;
        d[i + 2] = b;
        d[i + 3] = 255;
      }
    }
    const tmp = makeCanvas(gw, gh);
    tmp.getContext("2d").putImageData(img, 0, 0);
    const c = out.getContext("2d");
    c.imageSmoothingQuality = "high";
    c.drawImage(tmp, 0, 0, out.width, out.height);
    // a hairline of light along the very top of the bevel
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const by = this.surfaceH;
    const lg = c.createLinearGradient(0, 0, w, 0);
    lg.addColorStop(0, "rgba(255,214,170,0)");
    lg.addColorStop(0.12, "rgba(255,214,170,.55)");
    lg.addColorStop(0.5, "rgba(255,226,190,.8)");
    lg.addColorStop(0.88, "rgba(255,214,170,.55)");
    lg.addColorStop(1, "rgba(255,214,170,0)");
    c.fillStyle = lg;
    c.fillRect(0, by - 0.5, w, 1.4);
    // the back edge dissolves into the dark wall
    const bk = c.createLinearGradient(0, 0, 0, this.surfaceH * 0.16);
    bk.addColorStop(0, "rgba(10,4,3,.95)");
    bk.addColorStop(1, "rgba(10,4,3,0)");
    c.fillStyle = bk;
    c.fillRect(0, 0, w, this.surfaceH * 0.16);
    return out;
  }

  /**
   * Draw the desk: wood, then (in order) contact shadows, the mirror layer, the lamp sheen and per-element glows.
   * @param {{ shadows?: Array<{x:number,y:number,rx:number,ry:number,a:number}>, reflect?: (ctx: CanvasRenderingContext2D) => void, glows?: Array<{x:number,y:number,rx:number,ry:number,a:number}> }} parts
   */
  draw(parts = {}) {
    if (!this.wood) return;
    const { ctx, w, h, dpr } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.drawImage(this.wood, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sh = this.surfaceH;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, sh);
    ctx.clip();
    // contact shadows
    for (const s of parts.shadows ?? []) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(1, s.ry / s.rx);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s.rx);
      g.addColorStop(0, `rgba(0,0,0,${s.a})`);
      g.addColorStop(0.55, `rgba(0,0,0,${s.a * 0.55})`);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, s.rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // mirror layer (the rig draws into it, already clipped and faded)
    if (parts.reflect) {
      const lc = this.layer.getContext("2d");
      lc.setTransform(1, 0, 0, 1, 0, 0);
      lc.globalCompositeOperation = "source-over";
      lc.clearRect(0, 0, this.layer.width, this.layer.height);
      lc.setTransform(dpr, 0, 0, dpr, 0, 0);
      parts.reflect(lc);
      // mahogany absorbs: warm the mirror image
      lc.setTransform(1, 0, 0, 1, 0, 0);
      lc.globalCompositeOperation = "source-atop";
      lc.fillStyle = "rgba(150,70,34,.32)";
      lc.fillRect(0, 0, this.layer.width, this.layer.height);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "screen";
      ctx.drawImage(this.layer, 0, 0);
      ctx.restore();
    }
    // specular sheen: the overhead lamp's long soft reflection, plus a thin hot streak
    ctx.globalCompositeOperation = "screen";
    const lx = this.lampX;
    const k = this.lampStrength;
    ctx.save();
    ctx.translate(lx, sh * 0.34);
    ctx.scale(1, 0.2);
    const lamp = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.42);
    lamp.addColorStop(0, `rgba(255,196,150,${0.3 * k})`);
    lamp.addColorStop(0.35, `rgba(240,150,100,${0.13 * k})`);
    lamp.addColorStop(1, "rgba(200,100,60,0)");
    ctx.fillStyle = lamp;
    ctx.fillRect(-w, -w, w * 2, w * 2);
    ctx.restore();
    const streak = ctx.createLinearGradient(0, 0, w, 0);
    const sx = clamp(lx / w, 0, 1);
    streak.addColorStop(clamp(sx - 0.4, 0, 1), "rgba(255,210,170,0)");
    streak.addColorStop(sx, `rgba(255,226,196,${0.2 * k})`);
    streak.addColorStop(clamp(sx + 0.4, 0, 1), "rgba(255,210,170,0)");
    ctx.fillStyle = streak;
    ctx.fillRect(0, sh * 0.5, w, 1.6);
    ctx.fillRect(0, sh * 0.5 + 6, w, 0.8);
    // glows under each element
    for (const s of parts.glows ?? []) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(1, s.ry / s.rx);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s.rx);
      g.addColorStop(0, `rgba(255,205,165,${s.a})`);
      g.addColorStop(1, "rgba(255,160,110,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, s.rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    // darken far corners (the desk falls into shadow)
    ctx.globalCompositeOperation = "source-over";
    const vg = ctx.createLinearGradient(0, 0, w, 0);
    vg.addColorStop(0, "rgba(6,2,2,.55)");
    vg.addColorStop(0.18, "rgba(6,2,2,0)");
    vg.addColorStop(0.82, "rgba(6,2,2,0)");
    vg.addColorStop(1, "rgba(6,2,2,.55)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, sh);
  }
}

// ======================================================================================================================
/**
 * Mirrors elements in a MahoganyDesk. Each item gives:
 *   mover   Element whose bounding box is read live (include every transform: bob, hover, parallax)
 *   anchor  Element that does not move (optional): its bottom edge is the contact line on the desk. Without one, `plane`.
 *   plane   (deskTopY, deskSurfaceH) => y in desk CSS px of the reflection plane for floating things (default: the anchor's bottom)
 *   source  (w, h, dpr) => canvas drawn at exactly the mover's current size (cached by the rig)
 *   key     string that changes when `source` should be redrawn (text, font, ...)
 *   baseFrac  where the element's foot is within its box, 0..1 (text sits on its baseline; default 1 = the bottom edge)
 *   squash  vertical foreshortening of the mirror image (0..1)
 *   reach   CSS px below the plane where the reflection has fully faded
 *   gain    reflectivity (0..1)
 *   fan     horizontal spread per px of distance from the plane (perspective: tall things splay)
 *   liftFade  CSS px of lift above the plane over which the reflection loses 63% of its strength
 *   shadow  draw a contact shadow
 */
export class DeskReflections {
  constructor(desk) {
    this.desk = desk;
    this.items = [];
    this.sig = "";
    this.viewerX = 0.5; // 0..1 across the desk: where the viewer is (shifts / fans the mirror images)
    this.lamp = 0.42; // 0..1
    this.dirty = true;
  }
  add(item) {
    this.items.push({ baseFrac: 1, squash: 0.5, reach: 140, gain: 0.55, fan: 0.0007, liftFade: 220, shadow: false, key: "", ...item, _src: null, _levels: null, _skey: "" });
    this.dirty = true;
  }
  /** Read layout, redraw the desk if anything that matters changed. Returns true when it drew. */
  frame() {
    const desk = this.desk;
    if (desk.resize()) this.dirty = true;
    if (!desk.wood) return false;
    const dr = desk.canvas.getBoundingClientRect();
    const state = [];
    const live = [];
    for (const it of this.items) {
      const mr = it.mover.getBoundingClientRect();
      const x = mr.left - dr.left;
      const y = mr.top - dr.top;
      let plane;
      if (it.plane) plane = it.plane(0, desk.surfaceH);
      else {
        const ar = (it.anchor ?? it.mover).getBoundingClientRect();
        plane = ar.bottom - dr.top;
      }
      live.push({ it, x, y, w: mr.width, h: mr.height, plane });
      state.push(x.toFixed(2), y.toFixed(2), mr.width.toFixed(1), mr.height.toFixed(1), plane.toFixed(2));
    }
    state.push(this.viewerX.toFixed(3), this.lamp.toFixed(3), desk.w, desk.h, desk.dpr);
    const sig = state.join("|");
    if (!this.dirty && sig === this.sig) return false;
    this.sig = sig;
    this.dirty = false;
    desk.lampX = this.lamp * desk.w;
    const shadows = [];
    const glows = [];
    const draws = [];
    for (const L of live) {
      const { it } = L;
      const bottom = L.y + L.h * it.baseFrac;
      const lift = Math.max(0, L.plane - bottom); // how far its base floats above the desk
      const strength = Math.exp(-lift / it.liftFade); // the higher it floats, the weaker its mirror image
      const cx = L.x + L.w / 2;
      if (it.shadow) {
        const near = Math.exp(-lift / 70);
        shadows.push({ x: cx, y: L.plane + 3, rx: L.w * (0.55 + lift / 260), ry: L.w * 0.11 * (1 + lift / 220), a: 0.55 * near });
      }
      glows.push({ x: cx, y: L.plane + Math.min(it.reach, L.h * it.squash) * 0.35 + lift * it.squash, rx: L.w * 0.7, ry: Math.max(10, it.reach * 0.38), a: 0.16 * it.gain * strength });
      draws.push({ L, strength });
    }
    desk.draw({
      shadows,
      glows,
      reflect: (ctx) => {
        for (const { L, strength } of draws) this.#reflect(ctx, L, strength);
      },
    });
    return true;
  }

  #sources(it, w, h, dpr) {
    const key = `${it.key}|${Math.round(w)}x${Math.round(h)}@${dpr}`;
    if (it._skey !== key) {
      const src = it.source(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), dpr);
      it._levels = [src, blurred(src, 2.5 * dpr), blurred(src, 6 * dpr)];
      it._skey = key;
    }
    return it._levels;
  }

  #reflect(ctx, L, strength) {
    const { it } = L;
    const desk = this.desk;
    const dpr = desk.dpr;
    if (L.w < 2 || L.h < 2) return;
    const levels = this.#sources(it, L.w, L.h, dpr);
    const sw = levels[0].width;
    const sh = levels[0].height;
    const k = it.squash;
    const bottom = L.y + L.h * it.baseFrac;
    const plane = L.plane;
    const top0 = plane + (plane - bottom) * k; // where the mirror image of the element's base lands
    const surfaceH = desk.surfaceH;
    const cxv = this.viewerX * desk.w;
    const from = Math.max(top0, plane);
    const to = Math.min(plane + (plane - L.y) * k, plane + it.reach, surfaceH);
    if (to <= from) return;
    const stepSrc = (1 / k) * (sh / L.h); // source rows per 1 CSS px of mirror image
    ctx.imageSmoothingQuality = "high";
    for (let yy = Math.floor(from); yy < to; yy += 1) {
      const d = yy + 0.5 - plane; // distance below the contact line
      const t = clamp(d / it.reach, 0, 1);
      // source row for this mirror row (mirror about the plane, undo the squash)
      const yo = plane - (yy + 0.5 - plane) / k; // y of the original in desk px
      const fy = (yo - L.y) / L.h;
      if (fy < 0 || fy > 1) continue;
      const sy = clamp(fy * sh - stepSrc / 2, 0, sh - 1);
      const sHt = Math.min(stepSrc, sh - sy);
      // fade and blur with distance; widen the row (perspective) and lean it toward the viewer
      const env = Math.pow(1 - t, 1.7) * it.gain * strength;
      if (env < 0.004) continue;
      const spread = 1 + it.fan * Math.max(0, d);
      // perspective: each row still widens with distance (dw), but the mirror image leans TOWARD the viewer,
      // so its centre is pulled toward cxv (was pushed away from cxv, which made the parallax run backward)
      const pull = 1 - it.fan * Math.max(0, d);
      const dw = L.w * spread;
      const centre = cxv + (L.x + L.w / 2 - cxv) * pull + (this.viewerX - 0.5) * 0.06 * d;
      const sx = centre - dw / 2;
      // blend between the sharp and the two blurred copies
      const b1 = smooth(t / 0.45);
      const b2 = smooth((t - 0.3) / 0.6);
      const w0 = (1 - b1) * (1 - b2);
      const w2 = b2;
      const w1 = 1 - w0 - w2;
      const lv = [w0, w1, w2];
      for (let i = 0; i < 3; i++) {
        if (lv[i] < 0.02) continue;
        ctx.globalAlpha = env * lv[i];
        ctx.drawImage(levels[i], 0, sy, sw, Math.max(0.5, sHt), sx, yy, dw, 1);
      }
    }
    ctx.globalAlpha = 1;
  }
}
