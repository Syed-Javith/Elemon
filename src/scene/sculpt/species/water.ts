// Water family: Drizzlet (sleek otter-turtle pup), Rivershell (ridged-shell river otter) and Tsunamaw (rock-shelled tide beast).
// Built on the same lean proportions as Emberkit/Blazefang, with aquatic detail: head crest fins, cheek frills,
// whisker pads, webbed paddle tails and a deep-back-to-pale-belly gradient.
import { add, countershade, dorsal, ear, horn, lerp, quadSpec, shade, shell, SIDES, type QuadLayout, type QuadParams } from '../kit';
import type { SculptBuilder, V3 } from '../sdf';
import type { IrisSpec } from '../types';

const SEA: IrisSpec = { inner: '#c8f4ff', mid: '#3aa0e8', outer: '#0c2f5a', pupil: 'round' };
const DEEP: IrisSpec = { inner: '#e8fbff', mid: '#2b7fd0', outer: '#071c3a', pupil: 'slit' };

function waterColors(body: string, belly: string, sock: string) {
  return { body, dark: shade(body, 0.62), light: shade(body, 1.12), belly, sock, claw: '#e8eef2', liner: '#0b1e33', mouth: '#2a1630', nose: '#13233a' };
}

/** Vertical tail fluke behind the last tail point, with ribs and a notch between the lobes. */
function finTail(b: SculptBuilder, Lo: QuadLayout, size: number, color: string, rib: string) {
  const n = Lo.tailPts.length;
  const p = Lo.tailPts[n - 2], q = Lo.tailPts[n - 1];
  const bone = `tail${n - 2}`;
  const up = add(q, [0, size * 0.75, -size * 0.7]);
  const dn = add(q, [0, -size * 0.3, -size * 0.85]);
  const o = { bone, color, k: 0.02, surf: 'scale' as const, rough: 0.4 };
  b.tri(p, up, dn, 0.012, o);
  b.tri(q, up, add(lerp(up, dn, 0.5), [0, 0, size * 0.15]), 0.012, o);
  b.cone(p, up, 0.018, 0.006, { ...o, color: rib, k: 0.012 });
  b.cone(p, dn, 0.016, 0.006, { ...o, color: rib, k: 0.012 });
  b.cone(q, lerp(up, dn, 0.5), 0.012, 0.004, { ...o, color: rib, k: 0.01 });
  b.sphere(add(lerp(up, dn, 0.5), [0, 0, -size * 0.12]), size * 0.22, { bone, color, op: 'sub', k: 0.01 });
}

/** Swept-back fin crest along the top of the head, ribbed like a ray fin. */
function headCrest(b: SculptBuilder, Lo: QuadLayout, cy: number, size: number, color: string, rib: string) {
  const base: V3 = add(Lo.headC, [0, cy * 0.92, 0.04]);
  const back: V3 = add(base, [0, -size * 0.18, -size * 1.05]);
  const tip: V3 = add(base, [0, size * 0.62, -size * 0.72]);
  const o = { bone: 'head', color, k: 0.02, surf: 'scale' as const, rough: 0.38 };
  b.tri(base, tip, back, 0.01, o);
  for (const t of [0.25, 0.55, 0.85]) b.cone(add(base, [0, 0, -size * 0.1 * t]), lerp(tip, back, t * 0.8), 0.011, 0.003, { ...o, color: rib, k: 0.008 });
  // scalloped trailing edge
  b.sphere(add(lerp(tip, back, 0.5), [0, size * 0.12, -size * 0.18]), size * 0.24, { ...o, op: 'sub', k: 0.008 });
}

/** Feathery gill frills behind each cheek: three fanned fin spines. */
function cheekFrills(b: SculptBuilder, Lo: QuadLayout, cx: number, size: number, color: string, rib: string) {
  for (const sx of [1, -1]) {
    const root: V3 = add(Lo.headC, [sx * cx * 0.82, -0.02, -0.035]);
    const tips: V3[] = [add(root, [sx * size * 0.75, size * 0.55, -size * 0.55]), add(root, [sx * size * 0.95, size * 0.08, -size * 0.6]), add(root, [sx * size * 0.7, -size * 0.35, -size * 0.5])];
    const o = { bone: 'head', color, k: 0.018, surf: 'scale' as const, rough: 0.4 };
    b.tri(root, tips[0], tips[1], 0.009, o);
    b.tri(root, tips[1], tips[2], 0.009, o);
    for (const t of tips) b.cone(root, t, 0.011, 0.003, { ...o, color: rib, k: 0.006 });
  }
}

/** Whisker pads: cream puffs either side of the muzzle with dark whisker dots. */
function whiskerPads(b: SculptBuilder, Lo: QuadLayout, w: number, cream: string, dot: string) {
  const c = lerp(Lo.muzzleA, Lo.muzzleB, 0.62);
  for (const sx of [1, -1]) {
    const pad: V3 = add(c, [sx * w, -0.006, 0.004]);
    b.ellipsoid(pad, [w * 0.62, w * 0.5, w * 0.6], { bone: 'head', color: cream, k: 0.02, soft: 0.008 });
    for (const [dy, dz] of [[0.006, 0.006], [-0.004, 0.012], [-0.012, 0.0]]) b.sphere(add(pad, [sx * w * 0.52, dy, dz]), 0.0042, { bone: 'head', color: dot, op: 'sub', k: 0.002 });
  }
}

/** Pale droplet spots scattered along the flanks. */
function droplets(b: SculptBuilder, Lo: QuadLayout, x: number, color: string, pts: [number, number][]) {
  for (const sx of [1, -1]) for (const [y, z] of pts) {
    b.paint([sx * x, Lo.by + y, z], [0.06, 0.02, 0.026], color, { soft: 0.005, rough: 0.5 });
    b.paint([sx * x, Lo.by + y + 0.034, z - 0.026], [0.06, 0.01, 0.012], color, { soft: 0.004, rough: 0.5 });
  }
}

// ------------------------------------------------------------ Drizzlet: sleek pup with a small domed shell
const DRIZ_C = waterColors('#3f9fe6', '#eef8ff', '#2a6fb8');
const DRIZ: QuadParams = {
  legH: 0.34,
  bodyLen: 0.4,
  chest: [0.132, 0.158, 0.17],
  waist: [0.108, 0.122, 0.19],
  hips: [0.124, 0.142, 0.15],
  neck: { len: 0.17, angle: 0.95, r0: 0.094, r1: 0.078 },
  head: { cranium: [0.118, 0.104, 0.122], muzzleLen: 0.075, muzzle: [0.066, 0.04], muzzleDrop: 0.012, cheeks: true, brow: 0.45, eyeR: 0.031, eye: [0.062, 0.022, 0.09], eyeYaw: 0.42, noseR: 0.02, crown: true },
  leg: { r: 0.05, paw: 'paw' },
  tail: {
    pts: [[0, 0, 0], [0, 0.01, -0.1], [0, 0.03, -0.19], [0, 0.06, -0.27]],
    r: [0.06, 0.056, 0.045, 0.026],
    colors: ['#3f9fe6', '#4aa8ec', '#62b8f2'],
    lobes: true,
  },
  colors: DRIZ_C,
  surf: 'fur',
  rough: 0.62,
};

export const drizzletSpec = quadSpec(DRIZ, {
  id: 'drizzlet',
  iris: SEA,
  material: { sheen: 0.35, sheenColor: '#cdeeff', glowColor: '#6fd0ff', clearcoat: 0.45 },
  extras: (b, Lo) => {
    countershade(b, DRIZ, Lo, '#1f62ae');
    for (const [s, sx] of SIDES) ear(b, 'round', Lo.earBase(sx), sx, 0.72, `ear${s}`, { outer: '#2f86d0', inner: '#9fd8ff' });
    headCrest(b, Lo, DRIZ.head.cranium[1], 0.16, '#8fdcff', '#2a78c8');
    cheekFrills(b, Lo, DRIZ.head.cranium[0], 0.07, '#8fdcff', '#2a78c8');
    whiskerPads(b, Lo, 0.026, '#eef8ff', '#1a3a5a');
    shell(b, [0, Lo.by + 0.1, (Lo.chestC[2] + Lo.hipC[2]) / 2 - 0.03], [0.15, 0.1, 0.22], 'spine', { color: '#1f5fa8', plate: '#4aa0e8', rim: '#e8f6ff', ridges: 3 });
    droplets(b, Lo, 0.1, '#cdeeff', [[-0.02, 0.17], [-0.05, 0.08], [-0.01, -0.17], [-0.05, -0.08]]);
    finTail(b, Lo, 0.11, '#8fdcff', '#2a78c8');
  },
});

// ------------------------------------------------------------ Rivershell: lean river otter, ridged spiked shell, frilled head
const RIV_C = waterColors('#2f86e0', '#e6f4ff', '#184f9a');
const RIV: QuadParams = {
  legH: 0.44,
  bodyLen: 0.5,
  chest: [0.15, 0.185, 0.2],
  waist: [0.118, 0.138, 0.21],
  hips: [0.138, 0.162, 0.17],
  neck: { len: 0.24, angle: 0.9, r0: 0.102, r1: 0.078 },
  head: { cranium: [0.112, 0.098, 0.126], muzzleLen: 0.13, muzzle: [0.062, 0.034], muzzleDrop: 0.022, cheeks: true, brow: 0.75, eyeR: 0.026, eye: [0.06, 0.014, 0.092], eyeYaw: 0.42, teeth: '#f0f4f8', fangs: true, crown: true },
  leg: { r: 0.056, paw: 'paw' },
  tail: {
    pts: [[0, 0, 0], [0, 0.02, -0.13], [0, 0.05, -0.25], [0, 0.1, -0.35], [0, 0.16, -0.42]],
    r: [0.06, 0.058, 0.05, 0.038, 0.022],
    colors: ['#2f86e0', '#2f86e0', '#3f95e8', '#5aa8f0'],
    lobes: true,
  },
  colors: RIV_C,
  surf: 'fur',
  rough: 0.66,
};

export const rivershellSpec = quadSpec(RIV, {
  id: 'rivershell',
  iris: SEA,
  material: { sheen: 0.3, sheenColor: '#cdeeff', glowColor: '#6fd0ff', clearcoat: 0.4 },
  extras: (b, Lo) => {
    countershade(b, RIV, Lo, '#17468f');
    for (const [s, sx] of SIDES) ear(b, 'fin', Lo.earBase(sx), sx, 0.9, `ear${s}`, { outer: '#7cc8ff', inner: '#1d58b0' });
    headCrest(b, Lo, RIV.head.cranium[1], 0.2, '#7cc8ff', '#1d58b0');
    cheekFrills(b, Lo, RIV.head.cranium[0], 0.085, '#7cc8ff', '#1d58b0');
    whiskerPads(b, Lo, 0.024, '#e6f4ff', '#12304f');
    shell(b, [0, Lo.by + 0.11, (Lo.chestC[2] + Lo.hipC[2]) / 2 - 0.03], [0.185, 0.13, 0.3], 'spine', { color: '#173f88', plate: '#2c6cc8', rim: '#e0f2ff', ridges: 4, spikes: 3, spikeColor: '#eaf4ff' });
    // fin ridge running down the tail
    dorsal(b, Lo.tailPts[1][2], Lo.tailPts[3][2], 4, (z) => (z > Lo.tailPts[2][2] ? 'tail1' : 'tail2'), { color: '#7cc8ff', size: 0.04, shape: 'plate', surf: 'scale' });
    droplets(b, Lo, 0.115, '#cdeeff', [[-0.01, 0.24], [-0.05, 0.14], [-0.01, -0.24], [-0.05, -0.12]]);
    finTail(b, Lo, 0.15, '#7cc8ff', '#1d58b0');
  },
  requiredBones: ['tail3'],
});

// ------------------------------------------------------------ Tsunamaw: heavy tide beast, craggy shell, nose horn, fin crest
const TSU_C = { ...waterColors('#2462b8', '#d8ecff', '#123a78'), claw: '#d8d2c0' };
const TSU: QuadParams = {
  legH: 0.5,
  bodyLen: 0.62,
  chest: [0.2, 0.235, 0.245],
  waist: [0.152, 0.172, 0.25],
  hips: [0.172, 0.195, 0.2],
  neck: { len: 0.28, angle: 0.78, r0: 0.135, r1: 0.092 },
  head: { cranium: [0.122, 0.102, 0.136], muzzleLen: 0.2, muzzle: [0.074, 0.044], muzzleDrop: 0.028, jawR: 0.058, cheeks: true, brow: 1, eyeR: 0.024, eye: [0.068, 0.024, 0.086], eyeYaw: 0.5, crown: true, teeth: '#f0ece0', fangs: true },
  leg: { r: 0.074, paw: 'paw' },
  tail: {
    pts: [[0, 0, 0], [0, 0.03, -0.15], [0, 0.07, -0.29], [0, 0.13, -0.41], [0, 0.2, -0.5]],
    r: [0.085, 0.075, 0.06, 0.044, 0.026],
    colors: ['#2462b8', '#2462b8', '#2f74c8', '#3f86d8'],
  },
  colors: TSU_C,
  surf: 'scale',
  rough: 0.72,
};

export const tsunamawSpec = quadSpec(TSU, {
  id: 'tsunamaw',
  cell: 0.0125,
  iris: DEEP,
  material: { sheen: 0.12, sheenColor: '#bfe6ff', glowColor: '#6fd0ff', clearcoat: 0.3 },
  extras: (b, Lo) => {
    countershade(b, TSU, Lo, '#143a7c');
    for (const [s, sx] of SIDES) ear(b, 'fin', Lo.earBase(sx), sx, 1.05, `ear${s}`, { outer: '#4f92e0', inner: '#0f3a80' });
    headCrest(b, Lo, TSU.head.cranium[1], 0.22, '#5aa0ea', '#0f3a80');
    cheekFrills(b, Lo, TSU.head.cranium[0], 0.1, '#5aa0ea', '#0f3a80');
    shell(b, [0, Lo.by + 0.13, (Lo.chestC[2] + Lo.hipC[2]) / 2 - 0.03], [0.245, 0.17, 0.38], 'spine', { color: '#7d6a48', plate: '#9c8a66', rim: '#5e4f36', ridges: 5, rocky: true, spikes: 3, spikeColor: '#c4b694' });
    // nose horn and brow plates of the same stone
    horn(b, add(Lo.muzzleA, [0, 0.05, 0.06]), [0, 0.6, 0.6], [0, 1, -0.3], 0.14, 0.03, 'head', '#7d6a48', '#ddd0b0');
    for (const sx of [1, -1]) b.ellipsoid(add(Lo.headC, [sx * 0.068, 0.068, 0.006]), [0.05, 0.022, 0.06], { bone: 'head', color: '#7d6a48', k: 0.02, surf: 'rock', rough: 0.85, noise: { amp: 0.005, freq: 30 } });
    // barnacle knobs on the shoulders
    for (const sx of [1, -1]) for (const [y, z] of [[0.13, 0.31], [0.08, 0.36]]) b.sphere([sx * 0.15, Lo.by + y, z], 0.018, { bone: 'chest', color: '#c4b694', k: 0.012, surf: 'rock', rough: 0.8, noise: { amp: 0.003, freq: 40 } });
    dorsal(b, Lo.tailPts[1][2], Lo.tailPts[3][2], 4, (z) => (z > Lo.tailPts[2][2] ? 'tail1' : 'tail2'), { color: '#5aa0ea', size: 0.05, shape: 'plate', surf: 'scale' });
    droplets(b, Lo, 0.16, '#a8d4ff', [[0.0, 0.32], [-0.06, 0.2], [0.0, -0.3], [-0.06, -0.14]]);
    finTail(b, Lo, 0.18, '#5aa0ea', '#0f3a80');
  },
  requiredBones: ['tail3'],
});
