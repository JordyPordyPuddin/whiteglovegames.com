// ============================================================================
// slice_evaluator.mjs — 4Topo box-normalized human anatomy slice evaluator (v1)
// Bachari, Dec 28, 2026. Dependency-free ES module (Node or browser).
//
// Tissue IDs 1..6 match Kallie's anatomy_tissue_configs.mjs ANATOMY_CONSTANTS.
// IDs 7..9 (organ cavities) are additions proposed by this pilot.
//
// Body coordinates, millimetres at the spec's baseline boxes:
//   +x = subject's left, +y = anterior, +z = superior (z = 0 at the soles).
// Every internal quantity is a fraction of its enclosing 4Topo box (W, D, L),
// so resizing boxes rescales layers, bones, cavities, sockets and smin radii.
//
// API
//   evalAnatomySlice(bodySpec, regionOrWorldPos, boxScaleWDL)
//     regionOrWorldPos:
//       [x, y, z]                                   world point (mm)
//       { point: [x, y, z] }                        world point (mm)
//       { region, side?, local: [u, v, s] }         region-local: u,v in box
//                                                   half-units (-1..1), s 0..1
//                                                   from the region's top
//                                                   (foot: s 0 heel -> 1 toe)
//       { region, side?, s? }                       station descriptor (no point)
//     boxScaleWDL:
//       null | [sw, sd, sl] | { w, d, l } | { global: [sw,sd,sl], regions: { id: [sw,sd,sl] } }
//     returns { tissueId, tissueName, kallieTissueKey, signedDistanceMm (<0 inside),
//               normal: [nx,ny,nz], region, instance, side, q, s, inside, positionMm }
//   sampleSliceGrid(bodySpec, plane, atMm, boxScaleWDL, opts)  raster helper
//   resolveLayout(bodySpec, boxScaleWDL)                      instance frames
//   decodePack(bytes)                                         read .4topo pack
// ============================================================================

export const TISSUE = Object.freeze({
  OUTSIDE: 0,
  SKIN: 1,                    // Kallie: TISSUE_SKIN
  SUBCUTANEOUS_FAT: 2,        // Kallie: TISSUE_ADIPOSE_FAT
  FASCIA_TENDON: 3,           // Kallie: TISSUE_TENDON_FASCIA
  MUSCLE: 4,                  // Kallie: TISSUE_SKELETAL_MUSCLE
  CORTICAL_BONE: 5,           // Kallie: TISSUE_CORTICAL_BONE
  BONE_MARROW: 6,             // Kallie: TISSUE_TRABECULAR_MARROW
  THORACIC_ORGAN_CAVITY: 7,   // proposed
  ABDOMINAL_ORGAN_CAVITY: 8,  // proposed
  CRANIAL_CAVITY: 9,          // proposed (brain)
});

export const TISSUE_NAMES = Object.freeze({
  0: "outside", 1: "skin", 2: "subcutaneous_fat", 3: "fascia_tendon", 4: "muscle",
  5: "cortical_bone", 6: "bone_marrow", 7: "thoracic_organ_cavity",
  8: "abdominal_organ_cavity", 9: "cranial_cavity",
});

export const KALLIE_TISSUE_KEY = Object.freeze({
  1: "living_skin", 2: "adipose_fat", 3: "tendon_fascia_cartilage", 4: "skeletal_muscle",
  5: "cortical_bone_marrow", 6: "cortical_bone_marrow", 7: null, 8: null, 9: null,
});

// ---------------------------------------------------------------- binary pack
export function decodePack(input) {
  const buf = input instanceof Uint8Array ? input : new Uint8Array(input.buffer ?? input, input.byteOffset ?? 0, input.byteLength ?? input.length);
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const magic = String.fromCharCode(...buf.subarray(0, 8));
  if (magic !== "4TOPOAN1") throw new Error("not a 4TOPOAN1 anatomy pack: " + magic);
  const hlen = dv.getUint32(8, true);
  const spec = JSON.parse(new TextDecoder().decode(buf.subarray(12, 12 + hlen)));
  let off = (12 + hlen + 3) & ~3;
  const n = dv.getUint32(off, true); off += 4;
  const f = new Float32Array(n);
  for (let i = 0; i < n; i++) f[i] = dv.getFloat32(off + 4 * i, true);
  for (const r of spec.regions) for (const s of r.stations) {
    s.harm = Array.from(f.subarray(s.harmOff, s.harmOff + 8));
    delete s.harmOff;
  }
  return spec;
}

export function prepareSpec(spec) {
  if (spec.__prepared) return spec;
  const byId = {};
  for (const r of spec.regions) byId[r.id] = r;
  Object.defineProperty(spec, "__byId", { value: byId, enumerable: false, writable: true });
  Object.defineProperty(spec, "__prepared", { value: true, enumerable: false, writable: true });
  return spec;
}

// ---------------------------------------------------------------- scales
function normScale(s) {
  if (s == null) return [1, 1, 1];
  if (typeof s === "number") return [s, s, s];
  if (Array.isArray(s)) return [s[0] ?? 1, s[1] ?? 1, s[2] ?? 1];
  if (s.w !== undefined || s.d !== undefined || s.l !== undefined) return [s.w ?? 1, s.d ?? 1, s.l ?? 1];
  return null;
}

export function resolveScales(boxScaleWDL) {
  const out = { global: [1, 1, 1], regions: {}, adiposeScale: null };
  if (boxScaleWDL && typeof boxScaleWDL === "object" && !Array.isArray(boxScaleWDL)
      && (boxScaleWDL.global || boxScaleWDL.regions || boxScaleWDL.adiposeScale !== undefined || boxScaleWDL.subcutaneousFat !== undefined || boxScaleWDL.preset)) {
    out.global = normScale(boxScaleWDL.global) || [1, 1, 1];
    for (const [k, v] of Object.entries(boxScaleWDL.regions || {})) out.regions[k] = normScale(v) || [1, 1, 1];
    const a = boxScaleWDL.adiposeScale ?? boxScaleWDL.subcutaneousFat;
    if (a !== undefined && a !== null) out.adiposeScale = typeof a === "object" ? (a.scale ?? null) : Number(a);
    if (boxScaleWDL.preset) out.preset = boxScaleWDL.preset;
  } else out.global = normScale(boxScaleWDL) || [1, 1, 1];
  return out;
}

// adiposeScale: 1.0 = lean/athletic hero default; spec.adipose.cohortScale = Visible Human cohort shell.
export function resolveAdipose(spec, scales) {
  const ad = spec.adipose || { default: 1.0, cohortScale: 1.0, presets: {} };
  if (scales.preset && ad.presets && ad.presets[scales.preset] !== undefined) return ad.presets[scales.preset];
  if (scales.adiposeScale !== null && scales.adiposeScale !== undefined && Number.isFinite(scales.adiposeScale)) return Math.max(0, scales.adiposeScale);
  return ad.default ?? 1.0;
}

// Outer contour scale relative to the reference (cohort) contour.
function outerScaleOf(I, p) {
  const cohort = I.adiposeCohort ?? 1.0;
  return Math.max(0.2, 1 + p.fat * (I.adiposeScale - cohort));
}

function regionScale(scales, id) {
  const g = scales.global, r = scales.regions[id] || [1, 1, 1];
  return [g[0] * r[0], g[1] * r[1], g[2] * r[2]];
}

export function effectiveBox(spec, regionId, boxScaleWDL) {
  prepareSpec(spec);
  const r = spec.__byId[regionId];
  const s = regionScale(resolveScales(boxScaleWDL), regionId);
  return { W: r.box.W * s[0], D: r.box.D * s[1], L: r.box.L * s[2] };
}

// ---------------------------------------------------------------- layout
export function resolveLayout(spec, boxScaleWDL) {
  prepareSpec(spec);
  const scales = resolveScales(boxScaleWDL);
  const g = scales.global;
  const H = spec.statureMm * g[2];
  const latRef = {};
  for (const [k, v] of Object.entries(spec.layout.lateralRef)) {
    const rs = regionScale(scales, v.region);
    latRef[k] = spec.__byId[v.region].box.W * rs[0] * (v.factor ?? 1);
  }
  const instances = [];
  for (const r of spec.regions) {
    const rs = regionScale(scales, r.id);
    const W = r.box.W * rs[0], D = r.box.D * rs[1], L = r.box.L * rs[2];
    for (const it of r.instances) {
      let cx = 0;
      const lat = it.lateral;
      if (lat) {
        const ref = latRef[lat.ref];
        cx = lat.sign * (ref * (lat.offsetFrac ?? 0) + (lat.halfW ? W / 2 : 0));
        if (lat.fingerOffset !== undefined) {
          const hs = regionScale(scales, "hand_metacarpal");
          cx += lat.sign * lat.fingerOffset * spec.__byId.hand_metacarpal.box.W * hs[0];
        }
      }
      const cy = (it.yFracD || 0) * D + (it.yMm || 0) * g[1];
      const zTop = it.topFracH * H;
      const zBot = it.axis === "y" ? zTop - D : zTop - L;
      instances.push({
        region: r, id: r.id, side: it.side || "C", axis: it.axis || "z",
        cx, cy, z0: zBot, z1: zTop, W, D, L,
        key: r.id + (it.side && it.side !== "C" ? "_" + it.side : ""),
      });
    }
  }
  for (const I of instances) {
    const m = 0.35 * Math.max(I.W, I.D) + 30; // generous: covers adipose growth, ow/od > 1 and blends
    if (I.axis === "y") {
      I.bb = [I.cx - I.W / 2 - m, I.cx + I.W / 2 + m, I.cy - I.L / 2 - m, I.cy + I.L / 2 + m, I.z0 - m, I.z1 + m];
    } else {
      I.bb = [I.cx - I.W / 2 - m, I.cx + I.W / 2 + m, I.cy - I.D / 2 - m, I.cy + I.D / 2 + m, I.z0 - m, I.z1 + m];
    }
  }
  const adiposeScale = resolveAdipose(spec, scales);
  const adiposeCohort = (spec.adipose && spec.adipose.cohortScale) || 1.0;
  for (const I of instances) { I.adiposeScale = adiposeScale; I.adiposeCohort = adiposeCohort; }
  return { instances, statureMm: H, scales, adiposeScale };
}

// ---------------------------------------------------------------- profiles
const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const smooth = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };

let FAST_TISSUE = false;
const PROFILE_BINS = 512;
function profileAt(region, s) {
  let cache = region.__profCache;
  if (!cache) {
    cache = new Array(PROFILE_BINS + 1);
    Object.defineProperty(region, "__profCache", { value: cache, enumerable: false, writable: true });
  }
  const t = clamp01(s) * PROFILE_BINS;
  const i0 = Math.min(PROFILE_BINS - 1, Math.floor(t));
  const f = t - i0;
  let a = cache[i0];
  if (!a) { a = profileAtRaw(region, i0 / PROFILE_BINS); cache[i0] = a; }
  if (f < 1e-12) return a;
  let b = cache[i0 + 1];
  if (!b) { b = profileAtRaw(region, (i0 + 1) / PROFILE_BINS); cache[i0 + 1] = b; }
  const L = (k) => a[k] + (b[k] - a[k]) * f;
  return {
    n: L("n"), ow: L("ow"), od: L("od"), skin: L("skin"), fat: L("fat"), fascia: L("fascia"),
    harm: a.harm.map((v, i) => v + (b.harm[i] - v) * f),
  };
}

function profileAtRaw(region, s) {
  const st = region.stations;
  let a = st[0], b = st[0], t = 0;
  if (s >= st[st.length - 1].s) { a = b = st[st.length - 1]; }
  else if (s > st[0].s) {
    for (let i = 0; i < st.length - 1; i++) {
      if (s <= st[i + 1].s) { a = st[i]; b = st[i + 1]; t = smooth((s - a.s) / Math.max(1e-9, b.s - a.s)); break; }
    }
  }
  const L = (k) => a[k] + (b[k] - a[k]) * t;
  return {
    n: L("n"), ow: L("ow"), od: L("od"), skin: L("skin"), fat: L("fat"), fascia: L("fascia"),
    harm: a.harm.map((v, i) => v + (b.harm[i] - v) * t),
  };
}

function harmonic(h, th) {
  const c = Math.cos(th), s = Math.sin(th);
  const c2 = c * c - s * s, s2 = 2 * s * c;
  const c3 = c * c2 - s * s2, s3 = s * c2 + c * s2;
  const c4 = c2 * c2 - s2 * s2;
  return h[0] + h[1] * c + h[2] * s + h[3] * c2 + h[4] * s2 + h[5] * c3 + h[6] * s3 + h[7] * c4;
}

function rho(p, th) {
  const n = p.n;
  const base = Math.pow(Math.pow(Math.abs(Math.cos(th)), n) + Math.pow(Math.abs(Math.sin(th)), n), -1 / n);
  return Math.max(1e-6, base * harmonic(p.harm, th));
}

// local normalized coords: u across W, v across D, s along long axis (0 top / heel)
function localOf(I, x, y, z) {
  if (I.axis === "y") {
    return [(x - I.cx) / (I.W / 2), (z - (I.z0 + I.z1) / 2) / (I.D / 2), (y - (I.cy - I.L / 2)) / I.L];
  }
  return [(x - I.cx) / (I.W / 2), (y - I.cy) / (I.D / 2), (I.z1 - z) / I.L];
}

export function localToWorld(I, u, v, s) {
  if (I.axis === "y") return [I.cx + u * I.W / 2, I.cy - I.L / 2 + s * I.L, (I.z0 + I.z1) / 2 + v * I.D / 2];
  return [I.cx + u * I.W / 2, I.cy + v * I.D / 2, I.z1 - s * I.L];
}

function outerQ(I, u, v, s) {
  const p = profileAt(I.region, clamp01(s));
  const uu = u / p.ow, vv = v / p.od;
  const r = Math.hypot(uu, vv);
  const th = Math.atan2(vv, uu);
  return { q: r / rho(p, th), p };
}

// ---------------------------------------------------------------- SDF helpers
function sdEllipsoid(px, py, pz, rx, ry, rz) {
  rx = Math.max(rx, 1e-4); ry = Math.max(ry, 1e-4); rz = Math.max(rz, 1e-4);
  const k0 = Math.hypot(px / rx, py / ry, pz / rz);
  const k1 = Math.hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
  if (k1 < 1e-12) return -Math.min(rx, ry, rz);
  return (k0 * (k0 - 1)) / k1;
}

function sdRoundCone(p, a, b, r0, r1) {
  const ba = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l2 = ba[0] ** 2 + ba[1] ** 2 + ba[2] ** 2;
  if (l2 < 1e-9) return Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]) - Math.max(r0, r1);
  const rr = r0 - r1;
  const a2 = l2 - rr * rr;
  const pa = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const yy = pa[0] * ba[0] + pa[1] * ba[1] + pa[2] * ba[2];
  const zz = yy - l2;
  const xv = [pa[0] * l2 - ba[0] * yy, pa[1] * l2 - ba[1] * yy, pa[2] * l2 - ba[2] * yy];
  const x2 = xv[0] ** 2 + xv[1] ** 2 + xv[2] ** 2;
  const y2 = yy * yy * l2, z2 = zz * zz * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) / l2 - r1;
  if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) / l2 - r0;
  return (Math.sqrt(Math.max(0, x2 * a2 / l2)) + yy * rr) / l2 - r0;
}

function smin(a, b, k) {
  if (k <= 1e-6) return Math.min(a, b);
  const h = clamp01(0.5 + 0.5 * (b - a) / k);
  return b * (1 - h) + a * h - k * h * (1 - h);
}

function instanceSD(I, x, y, z) {
  // conservative reject: outside the instance bounding box by more than the blend margin
  const bb = I.bb;
  if (bb && FAST_TISSUE) {
    const dx = Math.max(bb[0] - x, x - bb[1], 0), dy = Math.max(bb[2] - y, y - bb[3], 0), dz = Math.max(bb[4] - z, z - bb[5], 0);
    if (dx > 0 || dy > 0 || dz > 0) {
      const dl = Math.hypot(dx, dy, dz);
      // dl is a lower bound on the true distance. Beyond 70 mm (> any blend radius)
      // this instance cannot own or blend the sample, so a positive sentinel is safe
      // for tissue classification. Signed distance is not exact here; tissue-only path only.
      if (dl > 70) return 1e6;
    }
  }
  const [u, v, s] = localOf(I, x, y, z);
  const o = outerQ(I, u, v, s);
  const p = o.p;
  const rp = Math.hypot(u * I.W / 2, v * I.D / 2);
  const R = rho(p, Math.atan2(v / p.od, u / p.ow));
  const th = Math.atan2(v / p.od, u / p.ow);
  const os = outerScaleOf(I, p);
  const rb = Math.hypot(R * Math.cos(th) * p.ow * I.W / 2, R * Math.sin(th) * p.od * I.D / 2) * os;
  // ray distance scaled by the local radius ratio -> good approximation of Euclidean distance
  let d = (rp - rb) * (rb > 1e-6 ? Math.min(1, Math.sqrt(p.ow * I.W * p.od * I.D) / 2 / Math.max(rb, 1e-6)) : 1);
  if (rp < 1e-9) d = -rb;
  const axial = Math.max(-s, s - 1) * I.L;
  const er = (I.region.endRound || 0) * Math.min(I.W, I.D) / 2;
  if (er > 0) {
    const dx = d + er, dy = axial + er;
    return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - er;
  }
  if (axial > 0) return Math.hypot(Math.max(d, 0), axial) + Math.min(Math.max(d, axial), 0);
  return Math.max(d, axial);
}

function blendK(A, B) {
  const la = A.region.blendWith || [], lb = B.region.blendWith || [];
  if (!la.includes(B.id) && !lb.includes(A.id)) return 0;
  if (A.side !== B.side && A.side !== "C" && B.side !== "C") return 0;
  const kA = (A.region.sminK || 0) * Math.min(A.W, A.D) / 2;
  const kB = (B.region.sminK || 0) * Math.min(B.W, B.D) / 2;
  return kA + kB;
}

function bodySD(layout, x, y, z) {
  const insts = layout.instances;
  const ds = new Array(insts.length);
  let bi = 0;
  for (let i = 0; i < insts.length; i++) {
    ds[i] = instanceSD(insts[i], x, y, z);
    if (ds[i] < ds[bi]) bi = i;
  }
  let d = ds[bi];
  for (let i = 0; i < insts.length; i++) {
    if (i === bi) continue;
    const k = blendK(insts[bi], insts[i]);
    if (k > 0 && ds[i] < d + k) d = smin(d, ds[i], k);
  }
  return { d, owner: bi, ds };
}

// ---------------------------------------------------------------- bones / cavities
function boneUnit(I) { return Math.sqrt((I.W / 2) * (I.D / 2)); }

function bonePoint(I, b, s, sx) {
  return localToWorld(I, (b.u || 0) * sx, b.v || 0, s);
}

function evalBones(I, P, s) {
  const bones = I.region.bones || [];
  const mirror = I.side === "R" ? -1 : 1;
  for (const b of bones) {
    const sx = b.mirror === false ? 1 : mirror;
    if (b.kind === "shaft") {
      if (s < b.s0 - 0.03 || s > b.s1 + 0.03) continue;
      const a = bonePoint(I, b, b.s0, sx), c = bonePoint(I, b, b.s1, sx);
      const ub = boneUnit(I);
      const dO = sdRoundCone(P, a, c, b.r0 * ub, b.r1 * ub);
      if (dO <= 0) {
        const m = b.marrow ?? 0.6;
        const dI = sdRoundCone(P, a, c, b.r0 * ub * m, b.r1 * ub * m);
        return dI <= 0 && m > 0 ? TISSUE.BONE_MARROW : TISSUE.CORTICAL_BONE;
      }
    } else if (b.kind === "ellipsoid" || b.kind === "plate") {
      const c = bonePoint(I, b, b.s, sx);
      const rx = b.ru * I.W / 2, ry = b.rv * I.D / 2, rz = b.rs * I.L;
      const dO = sdEllipsoid(P[0] - c[0], P[1] - c[1], P[2] - c[2], rx, ry, rz);
      if (dO <= 0) {
        if (b.shell) {
          const m = b.marrow ?? 0.85;
          const dI = sdEllipsoid(P[0] - c[0], P[1] - c[1], P[2] - c[2], rx * m, ry * m, rz * m);
          if (dI <= 0) return b.innerTissue ?? TISSUE.CRANIAL_CAVITY;
          return TISSUE.CORTICAL_BONE;
        }
        if (b.marrow) {
          const m = b.marrow;
          const dI = sdEllipsoid(P[0] - c[0], P[1] - c[1], P[2] - c[2], rx * m, ry * m, rz * m);
          if (dI <= 0) return TISSUE.BONE_MARROW;
        }
        return TISSUE.CORTICAL_BONE;
      }
    } else if (b.kind === "ring") {
      if (s < b.s0 || s > b.s1) continue;
      const cu = (P[0] - I.cx) / (I.W / 2), cv = (P[1] - I.cy) / (I.D / 2) - (b.v || 0);
      const e = Math.hypot(cu / b.ru, cv / b.rv);
      const unit = Math.min(b.ru * I.W / 2, b.rv * I.D / 2);
      const radial = Math.abs(e - 1) * unit - b.t * Math.min(I.W, I.D) / 2;
      if (radial <= 0) {
        const th = Math.atan2(cv / b.rv, cu / b.ru);
        const ribPhase = Math.cos(th * (b.ribs || 12) + s * (b.slope || 0));
        if (ribPhase < (b.gap ?? -0.35)) return TISSUE.MUSCLE; // intercostal space
        return TISSUE.CORTICAL_BONE;
      }
    }
  }
  return 0;
}

function evalCavity(I, P, s) {
  for (const c of I.region.cavities || []) {
    if (s < c.s0 || s > c.s1) continue;
    const t = (s - c.s0) / Math.max(1e-9, c.s1 - c.s0);
    const tp = c.taper ?? 0.12;
    const topK = c.taperTop === false ? 1 : Math.min(1, t / tp);
    const botK = c.taperBottom === false ? 1 : Math.min(1, (1 - t) / tp);
    const ends = Math.min(topK, botK);
    const k = Math.sqrt(Math.max(0, ends));
    const ru = (c.ru0 + (c.ru1 - c.ru0) * t) * k, rv = (c.rv0 + (c.rv1 - c.rv0) * t) * k;
    if (ru <= 1e-6 || rv <= 1e-6) continue;
    const cu = (P[0] - I.cx) / (I.W / 2), cv = (P[1] - I.cy) / (I.D / 2) - (c.v || 0);
    const n = c.n || 2;
    if (Math.pow(Math.abs(cu / ru), n) + Math.pow(Math.abs(cv / rv), n) <= 1) return c.tissue;
  }
  return 0;
}

function classifyInstance(I, x, y, z) {
  const [u, v, s] = localOf(I, x, y, z);
  const o = outerQ(I, u, v, s);
  const p = o.p;
  const os = outerScaleOf(I, p);
  const q = o.q / os; // q = 1 on the adipose-adjusted outer contour
  const fatT = p.fat * I.adiposeScale;
  const qSkin = 1 - p.skin;
  const qFat = qSkin - fatT;
  const qFascia = qFat - p.fascia;
  let tissue;
  if (q > qSkin) tissue = TISSUE.SKIN;
  else if (q > qFat) tissue = TISSUE.SUBCUTANEOUS_FAT;
  else if (q > qFascia) tissue = TISSUE.FASCIA_TENDON;
  else tissue = TISSUE.MUSCLE;
  const P = [x, y, z];
  if (tissue === TISSUE.MUSCLE) {
    const c = evalCavity(I, P, s);
    if (c) tissue = c;
  }
  const bt = evalBones(I, P, s);
  if (bt) tissue = bt;
  return { tissue, q, s };
}

function classifyBody(layout, owner, ds, x, y, z) {
  let oi = owner;
  for (let i = 0; i < ds.length; i++) if (ds[i] < ds[oi]) oi = i;
  const I = layout.instances[oi];
  const c = classifyInstance(I, x, y, z);
  // Overlapping regions: bones win over soft tissue, and an organ cavity in any
  // containing torso region wins over plain muscle (removes junction pinches).
  if (c.tissue !== TISSUE.CORTICAL_BONE && c.tissue !== TISSUE.BONE_MARROW) {
    for (let i = 0; i < ds.length; i++) {
      if (i === oi || ds[i] > 0) continue;
      const J = layout.instances[i];
      const cj = classifyInstance(J, x, y, z);
      if (cj.tissue === TISSUE.CORTICAL_BONE || cj.tissue === TISSUE.BONE_MARROW) { c.tissue = cj.tissue; break; }
      if (c.tissue === TISSUE.MUSCLE && cj.tissue >= TISSUE.THORACIC_ORGAN_CAVITY) c.tissue = cj.tissue;
    }
  }
  return { I, c };
}

// ---------------------------------------------------------------- public API
export function samplePoint(spec, layout, x, y, z, opts = {}) {
  const prevFast = FAST_TISSUE;
  if (opts.normals === false) FAST_TISSUE = true;
  try {
    return samplePointInner(spec, layout, x, y, z, opts);
  } finally {
    FAST_TISSUE = prevFast;
  }
}

function samplePointInner(spec, layout, x, y, z, opts = {}) {
  const { d, owner, ds } = bodySD(layout, x, y, z);
  if (opts.normals === false) {
    if (d > 0) return { tissueId: 0, signedDistanceMm: d, inside: false };
    const hit = classifyBody(layout, owner, ds, x, y, z);
    return { tissueId: hit.c.tissue, signedDistanceMm: d, inside: true, instance: hit.I.key, region: hit.I.id };
  }
  const eps = 0.3;
  const gx = bodySD(layout, x + eps, y, z).d - bodySD(layout, x - eps, y, z).d;
  const gy = bodySD(layout, x, y + eps, z).d - bodySD(layout, x, y - eps, z).d;
  const gz = bodySD(layout, x, y, z + eps).d - bodySD(layout, x, y, z - eps).d;
  const gl = Math.hypot(gx, gy, gz) || 1;
  const normal = [gx / gl, gy / gl, gz / gl];
  if (d > 0) {
    return { tissueId: 0, tissueName: "outside", kallieTissueKey: null, signedDistanceMm: d, normal, region: null, instance: null, side: null, inside: false, positionMm: [x, y, z] };
  }
  const { I, c } = classifyBody(layout, owner, ds, x, y, z);
  return {
    tissueId: c.tissue, tissueName: TISSUE_NAMES[c.tissue], kallieTissueKey: KALLIE_TISSUE_KEY[c.tissue] ?? null,
    signedDistanceMm: d, normal, region: I.id, instance: I.key, side: I.side,
    q: c.q, s: c.s, inside: true, positionMm: [x, y, z],
  };
}

function findInstance(layout, region, side) {
  const I = layout.instances.find((i) => i.id === region && (!side || i.side === side || i.side === "C"));
  if (!I) throw new Error("unknown region " + region);
  return I;
}

export function evalAnatomySlice(bodySpec, regionOrWorldPos, boxScaleWDL = null) {
  const spec = prepareSpec(bodySpec);
  const layout = resolveLayout(spec, boxScaleWDL);
  let query = regionOrWorldPos;
  if (typeof query === "string") query = { region: query };
  let p = null;
  if (Array.isArray(query)) p = query;
  else if (query && query.point) p = query.point;
  else if (query && query.region && query.local) {
    const I = findInstance(layout, query.region, query.side);
    p = localToWorld(I, query.local[0], query.local[1], query.local[2]);
  } else if (query && query.region) {
    const I = findInstance(layout, query.region, query.side);
    return regionDescriptor(I, query.s ?? 0.5);
  }
  if (!p) throw new Error("evalAnatomySlice: expected [x,y,z], {point}, {region, local} or {region}");
  return samplePoint(spec, layout, p[0], p[1], p[2]);
}

function regionDescriptor(I, s) {
  const p = profileAt(I.region, s);
  const os = outerScaleOf(I, p);
  const qSkin = 1 - p.skin, qFat = qSkin - p.fat * I.adiposeScale, qFascia = qFat - p.fascia;
  return {
    region: I.id, instance: I.key, s,
    boxMm: { W: I.W, D: I.D, L: I.L },
    frame: { cx: I.cx, cy: I.cy, zBottom: I.z0, zTop: I.z1, axis: I.axis },
    profile: { n: p.n, harmonics: p.harm, outerWidthFrac: p.ow, outerDepthFrac: p.od },
    layerQ: { skinOuter: 1, skinInner: qSkin, fatInner: qFat, fasciaInner: qFascia },
    adipose: { adiposeScale: I.adiposeScale, cohortScale: I.adiposeCohort, outerScale: os },
    bones: I.region.bones || [], cavities: I.region.cavities || [],
    localToWorld: (u, v, ss) => localToWorld(I, u, v, ss),
  };
}

// Raster a slice. plane "axial" (z = at), "coronal" (y = at), "sagittal" (x = at).
// Axial grids are drawn with anterior (+y) up; coronal/sagittal with +z up.
export function sampleSliceGrid(bodySpec, plane, at, boxScaleWDL = null, opts = {}) {
  const spec = prepareSpec(bodySpec);
  const layout = resolveLayout(spec, boxScaleWDL);
  const px = opts.pixelMm ?? 1.0;
  const H = layout.statureMm;
  let uMin, uMax, vMin, vMax;
  if (plane === "axial") { uMin = opts.uMin ?? -400; uMax = opts.uMax ?? 400; vMin = opts.vMin ?? -250; vMax = opts.vMax ?? 250; }
  else if (plane === "coronal") { uMin = opts.uMin ?? -400; uMax = opts.uMax ?? 400; vMin = opts.vMin ?? -20; vMax = opts.vMax ?? H + 20; }
  else { uMin = opts.uMin ?? -300; uMax = opts.uMax ?? 300; vMin = opts.vMin ?? -20; vMax = opts.vMax ?? H + 20; }
  const nu = Math.max(1, Math.ceil((uMax - uMin) / px)), nv = Math.max(1, Math.ceil((vMax - vMin) / px));
  const tissue = new Uint8Array(nu * nv);
  const sdf = new Float32Array(nu * nv);
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = uMin + (i + 0.5) * px, b = vMax - (j + 0.5) * px;
      let x, y, z;
      if (plane === "axial") { x = a; y = -b; z = at; }
      else if (plane === "coronal") { x = a; y = at; z = b; }
      else { x = at; y = a; z = b; }
      const r = samplePoint(spec, layout, x, y, z);
      tissue[j * nu + i] = r.tissueId;
      sdf[j * nu + i] = r.signedDistanceMm;
    }
  }
  return { nu, nv, tissue, sdf, uMin, uMax, vMin, vMax, pixelMm: px, plane, at };
}

export default { evalAnatomySlice, sampleSliceGrid, resolveLayout, decodePack, TISSUE, TISSUE_NAMES };
