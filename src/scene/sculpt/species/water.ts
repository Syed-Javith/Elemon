// Water family: Drizzlet (otter-turtle), Rivershell (ridged shell, spikes) and Tsunamaw (rock-shelled tide beast).
import { add, ear, horn, lerp, quadSpec, shade, shell, SIDES, type QuadLayout, type QuadParams } from '../kit';
import type { SculptBuilder } from '../sdf';
import type { IrisSpec } from '../types';

const SEA: IrisSpec = { inner: '#c8f4ff', mid: '#3aa0e8', outer: '#0c2f5a', pupil: 'round' };
const DEEP: IrisSpec = { inner: '#e8fbff', mid: '#2b7fd0', outer: '#071c3a', pupil: 'slit' };

function waterColors(body: string, belly: string) {
  return { body, dark: shade(body, 0.72), light: shade(body, 1.15), belly, sock: shade(body, 0.8), claw: '#e8eef2', liner: '#0b1e33', mouth: '#2a1630', nose: '#13233a' };
}

/** Vertical tail fluke behind the last tail point, with a rib down the middle. */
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
  // notch between the lobes
  b.sphere(add(lerp(up, dn, 0.5), [0, 0, -size * 0.12]), size * 0.22, { bone, color, op: 'sub', k: 0.01 });
}

// ------------------------------------------------------------ Drizzlet: small, round, smooth dome shell
const DRIZ_C = waterColors('#4aa8ff', '#d8f0ff');
const DRIZ: QuadParams = {
  legH: 0.28,
  bodyLen: 0.3,
  chest: [0.15, 0.15, 0.17],
  waist: [0.14, 0.14, 0.18],
  hips: [0.14, 0.14, 0.15],
  neck: { len: 0.11, angle: 1.0, r0: 0.1, r1: 0.09 },
  head: { cranium: [0.13, 0.12, 0.13], muzzleLen: 0.06, muzzle: [0.075, 0.055], muzzleDrop: 0.0, brow: 0.2, eyeR: 0.034, eye: [0.072, 0.03, 0.088], eyeYaw: 0.42, crown: false, noseR: 0.022 },
  leg: { r: 0.06, paw: 'stump' },
  tail: { pts: [[0, 0, 0], [0, 0.02, -0.08], [0, 0.04, -0.15], [0, 0.07, -0.21]], r: [0.06, 0.05, 0.035, 0.022], colors: ['#4aa8ff'] },
  colors: DRIZ_C,
  surf: 'fur',
  rough: 0.4,
  socks: false,
};

export const drizzletSpec = quadSpec(DRIZ, {
  id: 'drizzlet',
  iris: SEA,
  material: { sheen: 0.15, sheenColor: '#bfe6ff', glowColor: '#6fd0ff', clearcoat: 0.6 },
  extras: (b, Lo) => {
    for (const [s, sx] of SIDES) ear(b, 'fin', Lo.earBase(sx), sx, 0.75, `ear${s}`, { outer: '#7cc4ff', inner: '#2b6fd6' });
    shell(b, [0, Lo.by + 0.085, (Lo.chestC[2] + Lo.hipC[2]) / 2 - 0.02], [0.19, 0.14, 0.29], 'spine', { color: '#1d4fa8', plate: '#3f9ae6', rim: '#e8f6ff', ridges: 3 });
    finTail(b, Lo, 0.11, '#7cc4ff', '#2b6fd6');
    // cheek frills
    for (const sx of [1, -1]) b.ellipsoid(add(Lo.headC, [sx * 0.11, -0.03, -0.03]), [0.035, 0.05, 0.012], { bone: 'head', color: '#7cc4ff', k: 0.02, rot: [0, sx * 0.9, 0] });
  },
});

// ------------------------------------------------------------ Rivershell: sturdier, ridged shell with spikes
const RIV_C = waterColors('#2f86e8', '#cfeaff');
const RIV: QuadParams = {
  legH: 0.36,
  bodyLen: 0.4,
  chest: [0.17, 0.17, 0.19],
  waist: [0.15, 0.15, 0.2],
  hips: [0.15, 0.15, 0.17],
  neck: { len: 0.16, angle: 0.9, r0: 0.1, r1: 0.085 },
  head: { cranium: [0.12, 0.105, 0.13], muzzleLen: 0.1, muzzle: [0.07, 0.048], muzzleDrop: 0.01, brow: 0.7, eyeR: 0.028, eye: [0.066, 0.026, 0.086], eyeYaw: 0.45, crown: true },
  leg: { r: 0.065, paw: 'stump' },
  tail: { pts: [[0, 0, 0], [0, 0.03, -0.1], [0, 0.06, -0.2], [0, 0.1, -0.29]], r: [0.065, 0.055, 0.04, 0.024], colors: ['#2f86e8'] },
  colors: RIV_C,
  surf: 'fur',
  rough: 0.42,
  socks: false,
};

export const rivershellSpec = quadSpec(RIV, {
  id: 'rivershell',
  iris: SEA,
  material: { sheen: 0.1, sheenColor: '#bfe6ff', glowColor: '#6fd0ff', clearcoat: 0.5 },
  extras: (b, Lo) => {
    for (const [s, sx] of SIDES) ear(b, 'fin', Lo.earBase(sx), sx, 0.85, `ear${s}`, { outer: '#5aa8f5', inner: '#1d4fa8' });
    shell(b, [0, Lo.by + 0.095, (Lo.chestC[2] + Lo.hipC[2]) / 2 - 0.02], [0.215, 0.16, 0.36], 'spine', { color: '#1d4fa8', plate: '#2c66c4', rim: '#e0f2ff', ridges: 4, spikes: 2, spikeColor: '#e8f2ff' });
    finTail(b, Lo, 0.14, '#5aa8f5', '#1d4fa8');
    for (const sx of [1, -1]) b.ellipsoid(add(Lo.headC, [sx * 0.105, -0.025, -0.04]), [0.04, 0.06, 0.012], { bone: 'head', color: '#5aa8f5', k: 0.02, rot: [0, sx * 0.9, 0] });
  },
});

// ------------------------------------------------------------ Tsunamaw: heavy tide beast with a rocky shell and a horn
const TSU_C = { ...waterColors('#1f62c4', '#bfe2ff'), claw: '#d8d2c0' };
const TSU: QuadParams = {
  legH: 0.42,
  bodyLen: 0.5,
  chest: [0.21, 0.2, 0.22],
  waist: [0.19, 0.18, 0.23],
  hips: [0.18, 0.18, 0.19],
  neck: { len: 0.2, angle: 0.75, r0: 0.13, r1: 0.1 },
  head: { cranium: [0.13, 0.11, 0.14], muzzleLen: 0.15, muzzle: [0.085, 0.06], muzzleDrop: 0.015, jawR: 0.07, brow: 1, eyeR: 0.026, eye: [0.072, 0.03, 0.085], eyeYaw: 0.5, crown: true, teeth: '#f0ece0', fangs: true },
  leg: { r: 0.08, paw: 'stump' },
  tail: { pts: [[0, 0, 0], [0, 0.03, -0.13], [0, 0.07, -0.26], [0, 0.12, -0.37]], r: [0.08, 0.065, 0.045, 0.026], colors: ['#1f62c4'] },
  colors: TSU_C,
  surf: 'scale',
  rough: 0.5,
  socks: false,
};

export const tsunamawSpec = quadSpec(TSU, {
  id: 'tsunamaw',
  cell: 0.0125,
  iris: DEEP,
  material: { sheen: 0.05, sheenColor: '#bfe6ff', glowColor: '#6fd0ff', clearcoat: 0.35 },
  extras: (b, Lo) => {
    for (const [s, sx] of SIDES) ear(b, 'fin', Lo.earBase(sx), sx, 0.95, `ear${s}`, { outer: '#3f7fd8', inner: '#123f88' });
    shell(b, [0, Lo.by + 0.11, (Lo.chestC[2] + Lo.hipC[2]) / 2 - 0.02], [0.27, 0.19, 0.4], 'spine', { color: '#8a7550', plate: '#9c8a66', rim: '#6a5a3e', ridges: 5, rocky: true, spikes: 3, spikeColor: '#b8a888' });
    // nose horn
    horn(b, add(Lo.muzzleA, [0, 0.055, 0.05]), [0, 0.6, 0.6], [0, 1, -0.3], 0.13, 0.03, 'head', '#8a7550', '#d8ccb0');
    // brow plates
    for (const sx of [1, -1]) b.ellipsoid(add(Lo.headC, [sx * 0.07, 0.07, 0.0]), [0.05, 0.022, 0.06], { bone: 'head', color: '#8a7550', k: 0.02, surf: 'rock', rough: 0.85, noise: { amp: 0.005, freq: 30 } });
    finTail(b, Lo, 0.17, '#3f7fd8', '#123f88');
  },
});
