// Grass family: Sproutling (round seedling), Thornback (thorns and a flower bulb) and Verdantusk (tusked canopy beast).
import { add, dorsal, ear, horn, lerp, plant, quadSpec, shade, SIDES, type QuadLayout, type QuadParams } from '../kit';
import type { SculptBuilder } from '../sdf';
import type { IrisSpec } from '../types';

const LEAF_EYE: IrisSpec = { inner: '#f4ffc8', mid: '#7fc84a', outer: '#1f4a1a', pupil: 'round' };
const POISON_EYE: IrisSpec = { inner: '#ffd6ec', mid: '#c13d86', outer: '#3a0f2a', pupil: 'slit' };

function grassColors(body: string, belly: string) {
  return { body, dark: shade(body, 0.72), light: shade(body, 1.15), belly, sock: shade(body, 0.75), claw: '#f0ead8', liner: '#132a14', mouth: '#3a1a22', nose: '#1a2a1a' };
}

/** Leaf blade at the end of the tail. */
function leafTail(b: SculptBuilder, Lo: QuadLayout, size: number, leaf: string, vein: string) {
  const n = Lo.tailPts.length;
  const q = Lo.tailPts[n - 1];
  const bone = `tail${n - 2}`;
  const tip = add(q, [0, size * 0.8, -size * 0.6]);
  const mid = lerp(q, tip, 0.45);
  const side: [number, number, number] = [size * 0.32, 0, 0];
  const o = { bone, color: leaf, k: 0.02, surf: 'leaf' as const, rough: 0.55 };
  b.tri(q, add(mid, side), tip, 0.012, o);
  b.tri(q, add(mid, [-side[0], 0, 0]), tip, 0.012, o);
  b.cone(q, tip, 0.014, 0.004, { ...o, color: vein, k: 0.01 });
}

/** Top of the back at depth z, a little sunk in so attachments blend into the body. */
const backAt = (b: SculptBuilder, z: number, sink = 0.02): [number, number, number] => [0, b.surfaceY(0, z, 2.5, 0.2) - sink, z];

// ------------------------------------------------------------ Sproutling: round body, big head, leaf bud on the back
const SPR: QuadParams = {
  legH: 0.28,
  bodyLen: 0.3,
  chest: [0.15, 0.15, 0.16],
  waist: [0.145, 0.145, 0.17],
  hips: [0.14, 0.14, 0.15],
  neck: { len: 0.1, angle: 1.0, r0: 0.1, r1: 0.09 },
  head: { cranium: [0.14, 0.125, 0.135], muzzleLen: 0.06, muzzle: [0.075, 0.055], muzzleDrop: 0.0, brow: 0.2, eyeR: 0.034, eye: [0.074, 0.03, 0.09], eyeYaw: 0.42, crown: false, noseR: 0.02 },
  leg: { r: 0.058, paw: 'stump', claws: false },
  tail: { pts: [[0, 0, 0], [0, 0.03, -0.07], [0, 0.07, -0.12]], r: [0.04, 0.03, 0.02], colors: ['#6fd18a'] },
  colors: grassColors('#6fd18a', '#e4ffd8'),
  surf: 'fur',
};

export const sproutlingSpec = quadSpec(SPR, {
  id: 'sproutling',
  iris: LEAF_EYE,
  material: { sheen: 0.45, sheenColor: '#e4ffd8', glowColor: '#a6ff7a' },
  extras: (b, Lo) => {
    for (const [s, sx] of SIDES) ear(b, 'round', Lo.earBase(sx), sx, 1.05, `ear${s}`, { outer: '#6fd18a', inner: '#c8f0b8' });
    // darker leaf-shaped spots on the back
    for (const [x, z] of [[0.07, 0.06], [-0.08, -0.02], [0.05, -0.1]]) b.ellipsoid([x, Lo.by + 0.12, z], [0.035, 0.012, 0.05], { bone: 'spine', color: '#2f9a4a', k: 0.02, soft: 0.012 });
    const base = backAt(b, Lo.chestC[2] - 0.1, 0.005);
    plant(b, base, 'spine', { leaf: '#3fb85a', vein: '#2f9a4a', leaves: 4, size: 0.2, tilt: 0.95, bulb: { color: '#2f9a4a', petals: '#56cc6e', r: 0.055 } });
    leafTail(b, Lo, 0.1, '#3fb85a', '#2f9a4a');
  },
});

// ------------------------------------------------------------ Thornback: thorn row and a pink flower bulb
const THO: QuadParams = {
  legH: 0.36,
  bodyLen: 0.42,
  chest: [0.17, 0.17, 0.19],
  waist: [0.155, 0.155, 0.2],
  hips: [0.15, 0.155, 0.17],
  neck: { len: 0.16, angle: 0.9, r0: 0.1, r1: 0.085 },
  head: { cranium: [0.125, 0.11, 0.13], muzzleLen: 0.1, muzzle: [0.07, 0.05], muzzleDrop: 0.01, brow: 0.7, eyeR: 0.028, eye: [0.068, 0.026, 0.086], eyeYaw: 0.45, crown: true },
  leg: { r: 0.064, paw: 'stump' },
  tail: { pts: [[0, 0, 0], [0, 0.04, -0.1], [0, 0.09, -0.18], [0, 0.14, -0.24]], r: [0.05, 0.04, 0.03, 0.02], colors: ['#3fb36a'] },
  colors: grassColors('#3fb36a', '#d2f7c4'),
  surf: 'fur',
};

export const thornbackSpec = quadSpec(THO, {
  id: 'thornback',
  iris: LEAF_EYE,
  material: { sheen: 0.35, sheenColor: '#d2f7c4', glowColor: '#ff8ab8' },
  extras: (b, Lo) => {
    for (const [s, sx] of SIDES) ear(b, 'round', Lo.earBase(sx), sx, 1.0, `ear${s}`, { outer: '#3fb36a', inner: '#b8ecaa' });
    const base = backAt(b, Lo.chestC[2] - 0.14, 0.005);
    plant(b, base, 'spine', { leaf: '#2f9a4a', vein: '#1f7a38', leaves: 5, size: 0.27, tilt: 0.6, bulb: { color: '#e65d8f', petals: '#ff8ab8', r: 0.085 } });
    dorsal(b, Lo.hipC[2] + 0.02, Lo.tailPts[1][2], 4, (z) => (z > Lo.hipC[2] ? 'root' : 'tail0'), { color: '#1f6a34', size: 0.04, shape: 'spike', surf: 'shell' });
    // thorns on the shoulders
    for (const sx of [1, -1]) b.cone([sx * 0.13, Lo.by + 0.1, Lo.chestC[2]], [sx * 0.2, Lo.by + 0.18, Lo.chestC[2] - 0.05], 0.022, 0.003, { bone: 'chest', color: '#1f6a34', k: 0.012, surf: 'shell', rough: 0.4 });
    leafTail(b, Lo, 0.13, '#2f9a4a', '#1f7a38');
  },
});

// ------------------------------------------------------------ Verdantusk: tusks, horns, canopy with a big flower
const VER: QuadParams = {
  legH: 0.44,
  bodyLen: 0.52,
  chest: [0.22, 0.21, 0.23],
  waist: [0.2, 0.19, 0.24],
  hips: [0.19, 0.19, 0.2],
  neck: { len: 0.17, angle: 0.55, r0: 0.14, r1: 0.11 },
  head: { cranium: [0.135, 0.115, 0.14], muzzleLen: 0.16, muzzle: [0.09, 0.07], muzzleDrop: 0.04, jawR: 0.07, brow: 1, eyeR: 0.026, eye: [0.074, 0.032, 0.085], eyeYaw: 0.5, crown: true },
  leg: { r: 0.085, paw: 'stump' },
  tail: { pts: [[0, 0, 0], [0, 0.03, -0.1], [0, 0.07, -0.19], [0, 0.11, -0.26]], r: [0.06, 0.045, 0.032, 0.02], colors: ['#2a8f55'] },
  colors: grassColors('#2a8f55', '#c4ecb0'),
  surf: 'fur',
};

export const verdantuskSpec = quadSpec(VER, {
  id: 'verdantusk',
  cell: 0.0125,
  iris: POISON_EYE,
  material: { sheen: 0.25, sheenColor: '#c4ecb0', glowColor: '#ff5ab0' },
  extras: (b, Lo) => {
    for (const [s, sx] of SIDES) {
      ear(b, 'round', Lo.earBase(sx), sx, 1.0, `ear${s}`, { outer: '#2a8f55', inner: '#a8dc98' });
      // tusks curve forward and up out of the jaw
      horn(b, add(Lo.muzzleB, [sx * 0.05, -0.07, -0.06]), [sx * 0.3, -0.2, 1], [sx * 0.15, 1, 0.3], 0.17, 0.024, 'jaw', '#f2ecd8', '#fffaf0', 4);
      horn(b, Lo.hornBase(sx), [sx * 0.4, 0.7, -0.3], [sx * 0.3, 0.3, -1], 0.15, 0.024, 'head', '#3a2a22', '#c13d86');
    }
    const base = backAt(b, Lo.chestC[2] - 0.18, 0.03);
    plant(b, base, 'spine', { leaf: '#1f7a40', vein: '#155c2e', leaves: 7, size: 0.26, tilt: 0.45, bulb: { color: '#c13d86', petals: '#e86aa8', r: 0.085 } });
    dorsal(b, Lo.hipC[2] - 0.02, Lo.tailPts[2][2], 5, (z) => (z > Lo.hipC[2] - 0.08 ? 'root' : 'tail0'), { color: '#c13d86', size: 0.045, shape: 'spike', surf: 'shell' });
    // poison blotches on the flanks
    for (const sx of [1, -1]) for (const [y, z] of [[0.02, 0.1], [-0.03, -0.05], [0.04, -0.16]]) b.ellipsoid([sx * 0.18, Lo.by + y, z], [0.012, 0.03, 0.04], { bone: 'spine', color: '#a8327a', k: 0.015, soft: 0.012 });
    leafTail(b, Lo, 0.13, '#1f7a40', '#155c2e');
  },
});
