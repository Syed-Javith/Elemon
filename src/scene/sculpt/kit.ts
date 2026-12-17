// Reusable anatomy for code-sculpted creatures: vector helpers, parts, and a parametric quadruped.
// Model space: +Z forward, +Y up, ground at y = 0. Sizes are roughly "Emberkit units" (~1.1 tall).
import { SculptBuilder, type PrimOpts, type Surface, type V3 } from './sdf';
import type { EyeSpec } from './types';

// ---------------------------------------------------------------- vectors

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const lerp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mx = (p: V3, sx: number): V3 => [p[0] * sx, p[1], p[2]];
export const SIDES = [['L', 1], ['R', -1]] as const;

type O = Omit<PrimOpts, 'bone' | 'color'>;

// ---------------------------------------------------------------- parts

/** Smooth tapered chain through points (tails, necks, tentacles). Bones named `${prefix}${i}`. */
export function chain(
  b: SculptBuilder,
  pts: V3[],
  radii: number[],
  bone: (i: number) => string,
  color: (i: number) => string,
  o: (i: number) => O = () => ({}),
) {
  for (let i = 0; i < pts.length - 1; i++) b.cone(pts[i], pts[i + 1], radii[i], radii[i + 1], { bone: bone(i), color: color(i), k: 0.05, ...o(i) });
}

/** Side lobes along a chain so tails read as fluffy instead of tubular. */
export function lobes(b: SculptBuilder, pts: V3[], radii: number[], bone: (i: number) => string, color: (i: number) => string, from = 1, o: (i: number) => O = () => ({})) {
  for (let i = from; i < pts.length - 2; i++) {
    const c = lerp(pts[i], pts[i + 1], 0.5);
    const r = (radii[i] + radii[i + 1]) * 0.5;
    for (const sx of [1, -1]) b.ellipsoid(add(c, [sx * r * 0.55, 0, -r * 0.2]), [r * 0.55, r * 0.75, r * 0.6], { bone: bone(i), color: color(i), k: 0.05, ...o(i) });
  }
}

/** Curved horn: a tapering chain bending from `dir` toward `bend`. */
export function horn(b: SculptBuilder, base: V3, dir: V3, bend: V3, len: number, r: number, bone: string, color: string, tip: string, segs = 4, surf: Surface = 'shell') {
  let p = base;
  let d = dir;
  for (let i = 0; i < segs; i++) {
    const t = (i + 1) / segs;
    d = lerp(d, bend, 0.35);
    const n = Math.hypot(...d);
    const q = add(p, mul(d, len / segs / n));
    const r0 = r * (1 - (i / segs) * 0.85), r1 = r * (1 - t * 0.85);
    b.cone(p, q, r0, r1, { bone, color: i === segs - 1 ? tip : color, k: i === 0 ? 0.014 : 0.004, rough: 0.4, surf, soft: 0.008 });
    p = q;
  }
}

/** Pointed ear with an inner hollow (fox/cat), or a rounded one (rodent/bear), or a fin (aquatic). */
export function ear(
  b: SculptBuilder,
  kind: 'pointy' | 'round' | 'fin',
  base: V3,
  sx: number,
  size: number,
  bone: string,
  c: { outer: string; inner: string; tip?: string },
) {
  const n: V3 = [sx * 0.25, 0.1, 1];
  if (kind === 'pointy') {
    const tip = add(base, [sx * 0.054 * size, 0.185 * size, -0.033 * size]);
    b.cone(base, tip, 0.05 * size, 0.006, { bone, color: c.outer, k: 0.035, flat: { n, f: 2.3 } });
    if (c.tip) b.ellipsoid(lerp(base, tip, 0.86), [0.02 * size, 0.036 * size, 0.012 * size], { bone, color: c.tip, k: 0.012, soft: 0.012, rot: [0, 0, sx * -0.28] });
    b.cone(add(base, [sx * 0.006 * size, 0.015 * size, 0.017 * size]), lerp(base, add(tip, [0, 0, 0.016 * size]), 0.85), 0.032 * size, 0.004, {
      bone, color: c.inner, op: 'sub', k: 0.008, flat: { n, f: 2.6 }, soft: 0.006,
    });
  } else if (kind === 'round') {
    const ctr = add(base, [sx * 0.03 * size, 0.06 * size, -0.01]);
    b.ellipsoid(ctr, [0.055 * size, 0.06 * size, 0.022 * size], { bone, color: c.outer, k: 0.03, rot: [0.2, sx * 0.4, sx * -0.35] });
    b.ellipsoid(add(ctr, [sx * 0.004, 0.004, 0.016 * size]), [0.038 * size, 0.042 * size, 0.014 * size], { bone, color: c.inner, op: 'sub', k: 0.008, rot: [0.2, sx * 0.4, sx * -0.35], soft: 0.006 });
  } else {
    // fin ear: sweeps back and out, with ribs
    const root = base;
    const tipA = add(base, [sx * 0.12 * size, 0.07 * size, -0.11 * size]);
    const tipB = add(base, [sx * 0.04 * size, 0.0, -0.13 * size]);
    b.tri(root, tipA, tipB, 0.012 * size, { bone, color: c.outer, k: 0.025, surf: 'scale', rough: 0.45 });
    b.cone(root, tipA, 0.02 * size, 0.006, { bone, color: c.inner, k: 0.012, surf: 'scale', rough: 0.45 });
    b.cone(root, lerp(tipA, tipB, 0.5), 0.014 * size, 0.005, { bone, color: c.inner, k: 0.01, surf: 'scale' });
  }
}

/** Plates/spikes/scales along the top line, placed on the real surface. */
export function dorsal(
  b: SculptBuilder,
  zFrom: number,
  zTo: number,
  n: number,
  bone: (z: number) => string,
  o: { color: string; size: number; shape: 'scale' | 'spike' | 'plate'; taper?: number; surf?: Surface; glow?: number },
) {
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const z = zFrom + (zTo - zFrom) * t;
    const y = b.surfaceY(0, z, 2.5, 0.2);
    const s = o.size * (1 - t * (o.taper ?? 0.45));
    const common = { bone: bone(z), color: o.color, rough: 0.42, surf: o.surf ?? ('scale' as Surface), glow: o.glow ?? 0, soft: 0.005 };
    if (o.shape === 'scale') b.ellipsoid([0, y + s * 0.15, z], [s * 0.32, s * 0.75, s], { ...common, k: 0.008, rot: [-0.55, 0, 0] });
    else if (o.shape === 'plate') b.ellipsoid([0, y + s * 0.45, z], [s * 0.22, s * 1.0, s * 0.85], { ...common, k: 0.012, rot: [-0.3, 0, 0] });
    else b.cone([0, y - s * 0.2, z + s * 0.2], [0, y + s * 1.5, z - s * 0.6], s * 0.5, s * 0.06, { ...common, k: 0.015 });
  }
}

/** Overlapping belly scutes: thin plates facing outward along `n` (in the YZ plane), so they stand proud of the body. */
export function scutes(b: SculptBuilder, rows: { p: V3; n: [number, number]; w: number; h: number; bone: string }[], color: string, o: O = {}) {
  for (const { p, n, w, h, bone } of rows) b.ellipsoid(p, [w, h, h * 0.55], { bone, color, k: 0.012, soft: 0.008, surf: 'shell', rough: 0.4, ...o, rot: [-Math.atan2(n[0], n[1]), 0, 0] });
}

/** Flame-shaped fur licks (tail tips, manes). */
export function licks(b: SculptBuilder, at: V3, dirs: V3[], r: number, bone: string, color: string, glow = 0.8) {
  for (const d of dirs) b.cone(at, add(at, d), r, 0.006, { bone, color, k: 0.045, glow, soft: 0.04 });
}

/** Domed shell with plate ridges; `rocky` makes it craggy stone. */
export function shell(
  b: SculptBuilder,
  c: V3,
  r: V3,
  bone: string,
  o: { color: string; plate: string; rim: string; ridges: number; rocky?: boolean; spikes?: number; spikeColor?: string },
) {
  const surf: Surface = o.rocky ? 'rock' : 'shell';
  const noise = o.rocky ? { amp: 0.014, freq: 14 } : undefined;
  b.ellipsoid(c, r, { bone, color: o.color, k: 0.04, surf, rough: o.rocky ? 0.85 : 0.32, noise });
  // the lip stands proud of both the dome and the body so its edge stays clean
  b.ellipsoid(add(c, [0, -r[1] * 0.28, 0]), [r[0] * 1.17, r[1] * 0.17, r[2] * 1.13], { bone, color: o.rim, k: 0.01, surf, rough: 0.4, soft: 0.005 });
  // plates: one row along the spine and one ring around it
  const plates: V3[] = [];
  for (let i = 0; i < o.ridges; i++) plates.push([0, 0.98, -0.6 + (1.2 * i) / Math.max(1, o.ridges - 1)]);
  for (let i = 0; i < o.ridges + 2; i++) {
    const a = -0.9 + (1.8 * i) / (o.ridges + 1);
    for (const sx of [1, -1]) plates.push([sx * 0.62, 0.72, a * 0.75]);
  }
  for (const u of plates) {
    const p: V3 = [c[0] + u[0] * r[0], c[1] + u[1] * r[1] * 0.95, c[2] + u[2] * r[2]];
    b.ellipsoid(p, [r[0] * 0.26, r[1] * 0.12, r[2] * 0.22], { bone, color: o.plate, k: 0.025, surf, rough: o.rocky ? 0.8 : 0.28, soft: 0.012, noise: o.rocky ? { amp: 0.01, freq: 20 } : undefined });
  }
  for (let i = 0; i < (o.spikes ?? 0); i++) {
    const z = c[2] + r[2] * (0.35 - (0.8 * i) / Math.max(1, (o.spikes ?? 1) - 1));
    const y = c[1] + r[1] * 0.95;
    b.cone([0, y, z], [0, y + r[1] * 0.55, z - r[2] * 0.2], r[0] * 0.14, 0.006, { bone, color: o.spikeColor ?? o.plate, k: 0.015, surf, rough: 0.35 });
  }
}

/** Leaves fanning out of a base point, optionally with a flower bulb. */
export function plant(b: SculptBuilder, base: V3, bone: string, o: { leaf: string; vein: string; leaves: number; size: number; bulb?: { color: string; petals: string; r: number }; tilt?: number }) {
  for (let i = 0; i < o.leaves; i++) {
    const a = (i / o.leaves) * Math.PI * 2 + 0.3;
    const out: V3 = [Math.cos(a), 0, Math.sin(a)];
    const tilt = o.tilt ?? 0.75;
    const tip = add(base, [out[0] * o.size * Math.cos(tilt), o.size * Math.sin(tilt), out[2] * o.size * Math.cos(tilt)]);
    const side: V3 = [-out[2] * o.size * 0.36, 0, out[0] * o.size * 0.36];
    const mid = lerp(base, tip, 0.45);
    b.tri(base, add(mid, side), tip, 0.0085, { bone, color: o.leaf, k: 0.009, surf: 'leaf', rough: 0.55 });
    b.tri(base, sub(mid, side), tip, 0.0085, { bone, color: o.leaf, k: 0.009, surf: 'leaf', rough: 0.55 });
    b.cone(base, tip, 0.016, 0.005, { bone, color: o.vein, k: 0.006, surf: 'leaf', rough: 0.5 });
  }
  if (o.bulb) {
    const bc = add(base, [0, o.bulb.r * 0.8, 0]);
    b.ellipsoid(bc, [o.bulb.r, o.bulb.r * 0.85, o.bulb.r], { bone, color: o.bulb.color, k: 0.03, surf: 'leaf', rough: 0.45 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const tip = add(bc, [Math.cos(a) * o.bulb.r * 1.5, o.bulb.r * 0.9, Math.sin(a) * o.bulb.r * 1.5]);
      b.cone(add(bc, [0, o.bulb.r * 0.3, 0]), tip, o.bulb.r * 0.5, o.bulb.r * 0.12, { bone, color: o.bulb.petals, k: 0.02, surf: 'leaf', rough: 0.5, flat: { n: [0, 1, 0], f: 2.2 } });
    }
  }
}

/** Ring of tufts around the neck (fur mane or flame mane). */
export function mane(b: SculptBuilder, c: V3, r: number, bone: string, color: string, n: number, glow = 0, len = 0.09) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const dir: V3 = [Math.cos(a), Math.sin(a) * 0.9 + 0.35, -0.35];
    const base = add(c, [Math.cos(a) * r, Math.sin(a) * r * 0.9, 0]);
    b.cone(base, add(base, mul(dir, len)), len * 0.45, 0.008, { bone, color, k: 0.035, glow, soft: 0.03 });
  }
}

/**
 * Bat/dragon wing from a shoulder: arm bones (wing1 shoulder → wing2 wrist), fingers and membrane panels.
 * Bones `wing${s}` and `wing${s}2` must exist at `shoulder` and the returned wrist.
 */
export function wingLayout(shoulder: V3, sx: number, span: number): { wrist: V3; tips: V3[]; elbow: V3 } {
  const elbow = add(shoulder, [sx * span * 0.32, span * 0.26, -span * 0.12]);
  const wrist = add(elbow, [sx * span * 0.3, span * 0.08, span * 0.06]);
  const tips: V3[] = [
    add(wrist, [sx * span * 0.36, -span * 0.05, -span * 0.06]),
    add(wrist, [sx * span * 0.24, -span * 0.3, -span * 0.22]),
    add(wrist, [sx * span * 0.08, -span * 0.45, -span * 0.32]),
  ];
  return { elbow, wrist, tips };
}

export function membraneWing(
  b: SculptBuilder,
  s: 'L' | 'R',
  shoulder: V3,
  bodyBack: V3,
  span: number,
  c: { bone: string; membrane: string; claw: string },
) {
  const sx = s === 'L' ? 1 : -1;
  const { elbow, wrist, tips } = wingLayout(shoulder, sx, span);
  const w1 = `wing${s}`, w2 = `wing${s}2`;
  const arm = { color: c.bone, surf: 'scale' as Surface, rough: 0.5 };
  b.cone(shoulder, elbow, span * 0.07, span * 0.045, { ...arm, bone: w1, k: 0.05 });
  b.cone(elbow, wrist, span * 0.045, span * 0.032, { ...arm, bone: w1, k: 0.02 });
  b.sphere(wrist, span * 0.04, { ...arm, bone: w2, k: 0.015 });
  b.cone(wrist, add(wrist, [sx * span * 0.03, span * 0.07, span * 0.04]), span * 0.022, 0.003, { bone: w2, color: c.claw, k: 0.006, rough: 0.35, surf: 'shell' });
  const th = Math.max(0.013, span * 0.019);
  const mem = { color: c.membrane, surf: 'scale' as Surface, rough: 0.6, k: 0.012 };
  for (const tip of tips) b.cone(wrist, tip, span * 0.024, span * 0.008, { ...arm, bone: w2, k: 0.01 });
  b.tri(wrist, tips[0], tips[1], th, { ...mem, bone: w2 });
  b.tri(wrist, tips[1], tips[2], th, { ...mem, bone: w2 });
  b.tri(wrist, tips[2], elbow, th, { ...mem, bone: w1 });
  b.tri(elbow, tips[2], bodyBack, th, { ...mem, bone: w1 });
  b.tri(elbow, bodyBack, shoulder, th, { ...mem, bone: w1 });
  // scalloped trailing edge
  for (const [p, q] of [[tips[0], tips[1]], [tips[1], tips[2]]] as [V3, V3][]) {
    const m = lerp(p, q, 0.5);
    // centre just outside the edge so the sphere bites a notch instead of punching a hole
    const L = Math.hypot(...sub(p, q));
    const out = sub(m, wrist), ol = Math.hypot(...out);
    b.sphere(add(m, mul(out, (L * 0.14) / ol)), L * 0.27, { bone: w2, color: c.membrane, op: 'sub', k: 0.01 });
  }
}

// ---------------------------------------------------------------- heads (shared by every body plan)

export interface HeadLayout {
  headC: V3;
  muzzleA: V3;
  muzzleB: V3;
  jawA: V3;
  eyes: EyeSpec[];
}

export type HeadColors = { body: string; dark: string; belly: string; nose: string; liner: string; mouth: string };

/** Muzzle, jaw and eye anchors for a head centred at `headC` looking down +Z. */
export function headLayout(headC: V3, H: HeadParams): HeadLayout {
  const muzzleA = add(headC, [0, -H.cranium[1] * 0.26, H.cranium[2] * 0.62]);
  const muzzleB = add(muzzleA, [0, -H.muzzleDrop, H.muzzleLen]);
  const jawA = add(muzzleA, [0, -H.muzzle[0] * 0.95, -0.015]);
  const eyes: EyeSpec[] = SIDES.map(([, sx]) => ({ bone: 'head', pos: add(headC, mx(H.eye, sx)), yaw: sx * H.eyeYaw, pitch: -0.06, radius: H.eyeR }));
  return { headC, muzzleA, muzzleB, jawA, eyes };
}

/** Cranium, brow, muzzle, nose, jaw (bone `jaw`) and teeth, all on bone `head`. */
export function headParts(b: SculptBuilder, hl: HeadLayout, H: HeadParams, C: HeadColors) {
  const hc = hl.headC;
  b.ellipsoid(hc, H.cranium, { bone: 'head', color: C.body, k: 0.06 });
  if (H.crown !== false) b.ellipsoid(add(hc, [0, H.cranium[1] * 0.37, 0.008]), [H.cranium[0] * 0.67, H.cranium[1] * 0.5, H.cranium[2] * 0.72], { bone: 'head', color: C.dark, k: 0.05, soft: 0.025 });
  if (H.cheeks) {
    for (const sx of [1, -1]) {
      b.ellipsoid(add(hc, [sx * H.cranium[0] * 0.66, -H.cranium[1] * 0.56, H.cranium[2] * 0.24]), [H.cranium[0] * 0.54, H.cranium[1] * 0.5, H.cranium[2] * 0.58], { bone: 'head', color: C.belly, k: 0.05, soft: 0.01 });
      b.ellipsoid(add(hc, [sx * H.cranium[0], -H.cranium[1] * 0.7, -H.cranium[2] * 0.12]), [H.cranium[0] * 0.34, H.cranium[1] * 0.42, H.cranium[2] * 0.42], { bone: 'head', color: C.belly, k: 0.035, rot: [0, sx * 0.5, sx * 0.5] });
    }
  }
  b.cone(hl.muzzleA, hl.muzzleB, H.muzzle[0], H.muzzle[1], { bone: 'head', color: C.body, k: 0.05 });
  if (H.cheeks) for (const sx of [1, -1]) b.ellipsoid(add(lerp(hl.muzzleA, hl.muzzleB, 0.45), [sx * H.muzzle[0] * 0.48, -H.muzzle[0] * 0.6, 0]), [H.muzzle[0] * 0.55, H.muzzle[0] * 0.45, H.muzzleLen * 0.5], { bone: 'head', color: C.belly, k: 0.03, soft: 0.012 });
  if (H.brow > 0.35)
    for (const sx of [1, -1])
    b.ellipsoid(add(hc, [sx * H.eye[0] * 0.9, H.eye[1] + H.eyeR * 1.1, H.eye[2] - 0.008]), [H.eyeR * 1.4 * (0.7 + H.brow * 0.3), H.eyeR * (0.55 + H.brow * 0.35), H.eyeR * 1.2], { bone: 'head', color: C.dark, k: 0.03, rot: [0, 0, sx * -0.25] });
  const noseR = H.noseR ?? H.muzzle[1] * 0.72;
  b.ellipsoid(add(hl.muzzleB, [0, H.muzzle[1] * 0.28, H.muzzle[1] * 0.92]), [noseR, noseR * 0.74, noseR * 0.78], { bone: 'head', color: H.nose ?? C.nose, k: 0.012, rough: 0.28, soft: 0.004 });
  // lower jaw
  const jawR = H.jawR ?? H.muzzle[0] * 0.7;
  const jawB = add(hl.muzzleB, [0, -H.muzzle[1] * 0.85, -H.muzzleLen * 0.27]);
  b.cone(hl.jawA, jawB, jawR, jawR * 0.45, { bone: 'jaw', color: H.cheeks ? C.belly : C.body, k: 0.03, soft: 0.01 });
  if (H.teeth) {
    if (H.fangs) for (const sx of [1, -1]) b.cone(add(hl.muzzleB, [sx * H.muzzle[1] * 0.55, -H.muzzle[1] * 0.6, -0.012]), add(hl.muzzleB, [sx * H.muzzle[1] * 0.55, -H.muzzle[1] * 1.6, -0.008]), H.muzzle[1] * 0.2, 0.002, { bone: 'head', color: H.teeth, k: 0.004, rough: 0.3, surf: 'shell' });
    else b.ellipsoid(add(hl.muzzleB, [0, -H.muzzle[1] * 0.95, H.muzzle[1] * 0.45]), [H.muzzle[1] * 0.42, H.muzzle[1] * 0.5, H.muzzle[1] * 0.12], { bone: 'head', color: H.teeth, k: 0.006, rough: 0.3, surf: 'shell', soft: 0.004 });
  }
}

/** Eye sockets, nostrils and mouth line. Call after everything that adds volume to the head. */
export function headCarve(b: SculptBuilder, hl: HeadLayout, H: HeadParams, C: { liner: string; nose: string; mouth: string }) {
  for (const e of hl.eyes) b.sphere(e.pos, H.eyeR * 1.07, { bone: e.bone, color: C.liner, op: 'sub', k: 0.012, soft: 0.006 });
  const noseTip = add(hl.muzzleB, [0, H.muzzle[1] * 0.3, H.muzzle[1] * 1.45]);
  for (const sx of [1, -1]) b.sphere(add(noseTip, [sx * H.muzzle[1] * 0.3, 0, 0]), H.muzzle[1] * 0.17, { bone: 'head', color: C.nose, op: 'sub', k: 0.003, rough: 0.3 });
  const mouthC = add(lerp(hl.muzzleA, hl.muzzleB, 0.62), [0, -H.muzzle[0] * 0.62, 0]);
  b.ellipsoid(mouthC, [H.muzzle[0] * 0.7, 0.0045, H.muzzleLen * 0.36], { bone: 'jaw', color: C.mouth, op: 'sub', k: 0.006, soft: 0.004 });
}

/** Deep colour running along the back, over the crown and down the tail, fading into the flanks. */
export function countershade(b: SculptBuilder, P: QuadParams, Lo: QuadLayout, color: string, soft = 0.035) {
  const o = { soft, rough: P.rough ?? 0.8 };
  const mid = (Lo.chestC[2] + Lo.hipC[2]) / 2;
  b.paint([0, Lo.by + P.chest[1] * 0.95, mid], [P.chest[0] * 0.72, P.chest[1] * 0.5, P.bodyLen * 0.5 + P.chest[2]], color, o);
  const nm = lerp(Lo.neckBase, Lo.neckTop, 0.5);
  b.paint(add(nm, [0, P.neck.r0 * 0.75, -P.neck.r0 * 0.75]), [P.neck.r0 * 0.6, P.neck.len * 0.75, P.neck.r0 * 0.6], color, o);
  const H = P.head;
  b.paint(add(Lo.headC, [0, H.cranium[1] * 0.95, 0]), [H.cranium[0] * 0.6, H.cranium[1] * 0.42, H.cranium[2] * 1.1], color, { ...o, soft: soft * 0.7 });
  b.paint(add(lerp(Lo.muzzleA, Lo.muzzleB, 0.5), [0, H.muzzle[0] * 0.95, 0]), [H.muzzle[0] * 0.42, H.muzzle[0] * 0.45, H.muzzleLen * 0.8], color, { ...o, soft: soft * 0.5 });
}

// ---------------------------------------------------------------- quadruped template

export interface HeadParams {
  cranium: V3;
  muzzleLen: number;
  muzzle: [number, number];
  muzzleDrop: number;
  jawR?: number;
  cheeks?: boolean;
  brow: number;
  noseR?: number;
  nose?: string;
  eyeR: number;
  eye: V3; // offset of the left eye from the head centre
  eyeYaw: number;
  crown?: boolean;
  teeth?: string; // buck teeth / fangs colour
  fangs?: boolean;
}

export interface QuadParams {
  legH: number;
  bodyLen: number;
  chest: V3;
  waist: V3;
  hips: V3;
  neck: { len: number; angle: number; r0: number; r1: number };
  head: HeadParams;
  leg: { r: number; stance?: number; paw: 'paw' | 'stump'; claws?: boolean };
  tail: { pts: V3[]; r: number[]; colors: string[]; glow?: number[]; lobes?: boolean; surf?: Surface };
  colors: { body: string; dark: string; light: string; belly: string; sock: string; claw: string; liner: string; mouth: string; nose: string };
  surf: Surface;
  belly?: boolean;
  socks?: boolean;
  /** Body roughness; below ~0.6 the fur grain disappears (smooth, wet skin). */
  rough?: number;
}

export interface QuadLayout {
  by: number;
  chestC: V3;
  hipC: V3;
  neckBase: V3;
  neckTop: V3;
  headC: V3;
  muzzleA: V3;
  muzzleB: V3;
  jawA: V3;
  eyes: EyeSpec[];
  earBase: (sx: number) => V3;
  hornBase: (sx: number) => V3;
  shoulderTop: (sx: number) => V3;
  tailPts: V3[];
  front: { sh: V3; el: V3; wr: V3; paw: V3 };
  hind: { hip: V3; kn: V3; ho: V3; paw: V3 };
}

export function quadLayout(P: QuadParams): QuadLayout {
  const L = P.legH;
  const by = L + 0.02;
  const chestC: V3 = [0, by - 0.01, P.bodyLen / 2];
  const hipC: V3 = [0, by, -P.bodyLen / 2];
  const neckBase: V3 = [0, by + P.chest[1] * 0.35, chestC[2] + P.chest[2] * 0.55];
  const neckTop = add(neckBase, [0, Math.sin(P.neck.angle) * P.neck.len, Math.cos(P.neck.angle) * P.neck.len]);
  const H = P.head;
  const headC = add(neckTop, [0, H.cranium[1] * 0.35, H.cranium[2] * 0.35]);
  const { muzzleA, muzzleB, jawA, eyes } = headLayout(headC, H);
  const fx = P.chest[0] * 0.62 * (P.leg.stance ?? 1);
  const hx = P.hips[0] * 0.75 * (P.leg.stance ?? 1);
  const tailRoot: V3 = [0, by + P.hips[1] * 0.2, hipC[2] - P.hips[2] * 0.95];
  return {
    by, chestC, hipC, neckBase, neckTop, headC, muzzleA, muzzleB, jawA, eyes,
    earBase: (sx) => add(headC, [sx * H.cranium[0] * 0.62, H.cranium[1] * 0.6, -H.cranium[2] * 0.12]),
    hornBase: (sx) => add(headC, [sx * H.cranium[0] * 0.4, H.cranium[1] * 0.78, -H.cranium[2] * 0.25]),
    shoulderTop: (sx) => [sx * P.chest[0] * 0.45, by + P.chest[1] * 0.75, chestC[2] - 0.02],
    tailPts: P.tail.pts.map((p) => add(tailRoot, p)),
    front: { sh: [fx, L, chestC[2] + 0.045], el: [fx * 0.98, L * 0.58, chestC[2] + 0.025], wr: [fx * 0.95, L * 0.175, chestC[2] + 0.05], paw: [fx * 0.95, 0.03, chestC[2] + 0.08] },
    hind: { hip: [hx, L * 0.977, hipC[2] - 0.01], kn: [hx, L * 0.58, hipC[2] + 0.07], ho: [hx * 0.96, L * 0.28, hipC[2] - 0.05], paw: [hx * 0.94, 0.028, hipC[2] + 0.028] },
  };
}

export const QUAD_BONES = ['root', 'spine', 'chest', 'neck', 'head', 'jaw', 'earL', 'earR', 'shL', 'elL', 'wrL', 'hipL', 'knL', 'hoL', 'tail0'];

/** Skeleton for a quadruped layout. `extra` adds bones such as wings before primitives are placed. */
export function quadRig(b: SculptBuilder, P: QuadParams, Lo: QuadLayout) {
  b.bone('root', null, [0, Lo.by, Lo.hipC[2] + 0.04])
    .bone('spine', 'root', [0, Lo.by + 0.01, 0])
    .bone('chest', 'spine', [0, Lo.by + 0.02, Lo.chestC[2]])
    .bone('neck', 'chest', Lo.neckBase)
    .bone('head', 'neck', Lo.neckTop)
    .bone('jaw', 'head', add(Lo.jawA, [0, 0.006, -0.005]))
    .bone('earL', 'head', Lo.earBase(1))
    .bone('earR', 'head', Lo.earBase(-1));
  for (const [s, sx] of SIDES) {
    b.bone(`sh${s}`, 'chest', mx(Lo.front.sh, sx))
      .bone(`el${s}`, `sh${s}`, mx(Lo.front.el, sx))
      .bone(`wr${s}`, `el${s}`, mx(Lo.front.wr, sx))
      .bone(`hip${s}`, 'root', mx(Lo.hind.hip, sx))
      .bone(`kn${s}`, `hip${s}`, mx(Lo.hind.kn, sx))
      .bone(`ho${s}`, `kn${s}`, mx(Lo.hind.ho, sx));
  }
  const n = Lo.tailPts.length - 1;
  b.bone('tail0', 'root', Lo.tailPts[0]);
  for (let i = 1; i < n; i++) b.bone(`tail${i}`, `tail${i - 1}`, Lo.tailPts[i]);
}

/** Torso, neck, head, legs and tail for a quadruped. Species add ears, horns, shells, etc. afterwards. */
export function quadBody(b: SculptBuilder, P: QuadParams, Lo: QuadLayout) {
  const C = P.colors;
  const H = P.head;
  b.surf = P.surf;
  b.rough = P.rough ?? 0.8;
  const { by, chestC, hipC } = Lo;
  // torso
  b.ellipsoid(chestC, P.chest, { bone: 'chest', color: C.body, k: 0 });
  b.ellipsoid([0, by + 0.015, (chestC[2] + hipC[2]) / 2], P.waist, { bone: 'spine', color: C.body, k: 0.09 });
  b.ellipsoid(hipC, P.hips, { bone: 'root', color: C.body, k: 0.09 });
  b.ellipsoid([0, by + P.waist[1] * 0.68, (chestC[2] + hipC[2]) / 2], [P.waist[0] * 0.7, P.waist[1] * 0.55, P.bodyLen * 0.8], { bone: 'spine', color: C.dark, k: 0.07, soft: 0.03 });
  for (const sx of [1, -1]) b.ellipsoid([sx * P.waist[0] * 0.55, by - 0.02, (chestC[2] + hipC[2]) / 2 - 0.02], [P.waist[0] * 0.55, P.waist[1] * 0.75, P.bodyLen * 0.58], { bone: 'spine', color: C.light, k: 0.08, soft: 0.03 });
  if (P.belly !== false) {
    b.ellipsoid([0, by - P.waist[1] * 0.75, chestC[2] * 0.2], [P.waist[0] * 0.76, P.waist[1] * 0.58, P.bodyLen * 0.5], { bone: 'spine', color: C.belly, k: 0.07, soft: 0.02 });
    b.ellipsoid(add(chestC, [0, -P.chest[1] * 0.15, P.chest[2] * 0.7]), [P.chest[0] * 0.58, P.chest[1] * 0.6, P.chest[2] * 0.4], { bone: 'chest', color: C.belly, k: 0.08, soft: 0.014 });
  }
  // neck
  b.cone(Lo.neckBase, Lo.neckTop, P.neck.r0, P.neck.r1, { bone: 'neck', color: C.body, k: 0.08 });
  if (P.belly !== false) b.ellipsoid(add(lerp(Lo.neckBase, Lo.neckTop, 0.45), [0, -P.neck.r0 * 0.45, P.neck.r0 * 0.6]), [P.neck.r0 * 0.5, P.neck.r0 * 0.65, P.neck.r0 * 0.5], { bone: 'neck', color: C.belly, k: 0.06, soft: 0.014 });
  headParts(b, Lo, H, C);
  // legs
  const lr = P.leg.r;
  const legColor = P.socks !== false ? C.sock : C.body;
  for (const [s, sx] of SIDES) {
    const f = Lo.front, h = Lo.hind;
    b.ellipsoid(add(mx(f.sh, sx), [sx * 0.004, -lr * 0.8, -0.01]), [lr * 1.05, lr * 1.75, lr * 1.3], { bone: `sh${s}`, color: C.body, k: 0.06 });
    b.cone(mx(f.sh, sx), mx(f.el, sx), lr, lr * 0.7, { bone: `sh${s}`, color: C.body, k: 0.05 });
    b.cone(mx(f.el, sx), mx(f.wr, sx), lr * 0.66, lr * 0.47, { bone: `el${s}`, color: legColor, k: 0.025, soft: 0.035 });
    foot(b, mx(f.paw, sx), sx, `wr${s}`, lr, P.leg.paw, legColor, C.claw, P.leg.claws !== false);
    b.ellipsoid(add(mx(h.hip, sx), [0, -lr * 0.6, 0.015]), [lr * 1.1, lr * 1.86, lr * 1.7], { bone: `hip${s}`, color: C.body, k: 0.06 });
    b.cone(mx(h.hip, sx), mx(h.kn, sx), lr, lr * 0.7, { bone: `hip${s}`, color: C.body, k: 0.05 });
    b.cone(mx(h.kn, sx), mx(h.ho, sx), lr * 0.64, lr * 0.45, { bone: `kn${s}`, color: C.body, k: 0.03 });
    b.cone(mx(h.ho, sx), add(mx(h.paw, sx), [0, 0.012, -0.02]), lr * 0.45, lr * 0.41, { bone: `ho${s}`, color: legColor, k: 0.025, soft: 0.03 });
    foot(b, mx(h.paw, sx), sx, `ho${s}`, lr, P.leg.paw, legColor, C.claw, P.leg.claws !== false);
  }
  // tail
  const T = P.tail;
  const tb = (i: number) => `tail${Math.min(i, Lo.tailPts.length - 2)}`;
  chain(b, Lo.tailPts, T.r, tb, (i) => T.colors[Math.min(i, T.colors.length - 1)], (i) => ({ glow: T.glow?.[i] ?? 0, soft: 0.035, surf: T.surf }));
  if (T.lobes) lobes(b, Lo.tailPts, T.r, tb, (i) => T.colors[Math.min(i, T.colors.length - 1)], 1, (i) => ({ glow: T.glow?.[i] ?? 0, surf: T.surf }));
}

/** Eye sockets, nostrils and mouth line. Call after everything that adds volume to the head. */
export function quadCarve(b: SculptBuilder, P: QuadParams, Lo: QuadLayout) {
  headCarve(b, Lo, P.head, P.colors);
}

function foot(b: SculptBuilder, c: V3, sx: number, bone: string, lr: number, kind: 'paw' | 'stump', color: string, claw: string, claws: boolean) {
  const s = lr / 0.058;
  if (kind === 'stump') {
    b.ellipsoid([c[0], 0.03 * s, c[2] + 0.005], [0.05 * s, 0.035 * s, 0.058 * s], { bone, color, k: 0.03 });
    if (claws) for (const dx of [-0.026, 0, 0.026]) b.ellipsoid([c[0] + dx * sx * s, 0.016 * s, c[2] + 0.052 * s], [0.012 * s, 0.01 * s, 0.01 * s], { bone, color: claw, k: 0.006, rough: 0.35, surf: 'shell' });
    return;
  }
  b.ellipsoid([c[0], 0.03 * s, c[2]], [0.04 * s, 0.03 * s, 0.054 * s], { bone, color, k: 0.03 });
  const toeZ = c[2] + 0.045 * s;
  for (const dx of [-0.022, 0, 0.022]) {
    const tx = c[0] + dx * sx * s;
    b.ellipsoid([tx, 0.024 * s, toeZ], [0.0155 * s, 0.016 * s, 0.018 * s], { bone, color, k: 0.012 });
    if (claws) b.cone([tx, 0.026 * s, toeZ + 0.012 * s], [tx, 0.006 * s, toeZ + 0.03 * s], 0.0065 * s, 0.0018, { bone, color: claw, k: 0.003, rough: 0.35, soft: 0.003, surf: 'shell' });
  }
}

export { SculptBuilder };

// ---------------------------------------------------------------- colours and spec factory

/** Darken (k < 1) or lighten toward white (k > 1) an sRGB hex colour. */
export function shade(hex: string, k: number): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => (k <= 1 ? c * k : c + (255 - c) * (k - 1)));
  return '#' + ch.map((c) => Math.round(Math.max(0, Math.min(255, c))).toString(16).padStart(2, '0')).join('');
}

export interface QuadSpecOptions {
  id: string;
  cell?: number;
  iris: import('./types').IrisSpec;
  lidColor?: string;
  material: import('./types').MaterialSpec;
  /** Extra bones (wings…) added after the base rig. */
  bones?: (b: SculptBuilder, Lo: QuadLayout) => void;
  /** Ears, horns, shells, plants, manes… added after the body, before carving. */
  extras?: (b: SculptBuilder, Lo: QuadLayout) => void;
  accessories?: (Lo: QuadLayout) => import('./types').Accessory[];
  requiredBones?: string[];
}

export function quadSpec(P: QuadParams, o: QuadSpecOptions): import('./types').SculptSpec {
  const Lo = quadLayout(P);
  const cell = o.cell ?? 0.011;
  return {
    id: o.id,
    plan: 'quad',
    cell,
    build: (c: number) => {
      const b = new SculptBuilder(c * 3);
      quadRig(b, P, Lo);
      o.bones?.(b, Lo);
      quadBody(b, P, Lo);
      o.extras?.(b, Lo);
      quadCarve(b, P, Lo);
      return b;
    },
    eyes: Lo.eyes,
    iris: o.iris,
    lidColor: o.lidColor ?? P.colors.body,
    accessories: o.accessories?.(Lo) ?? [],
    material: o.material,
    requiredBones: [...QUAD_BONES, ...(o.requiredBones ?? [])],
  };
}

/** Last tail bone name and the tip position just above the final tail point. */
export function tailTip(Lo: QuadLayout, lift = 0.03): { bone: string; pos: V3 } {
  const n = Lo.tailPts.length;
  return { bone: `tail${n - 2}`, pos: add(Lo.tailPts[n - 1], [0, lift, 0]) };
}
