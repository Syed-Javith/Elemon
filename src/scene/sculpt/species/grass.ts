// Grass family: Sproutling (dappled seedling fawn), Thornback (thorny stalker with a flower bulb) and
// Verdantusk (tusked canopy beast). Lean Emberkit-style proportions; leaf-blade ears, fawn dapples,
// moss ruffs, bark socks and leafy antlers carry the plant theme instead of a plain green blob.
import { add, countershade, dorsal, ear, horn, lerp, mane, plant, quadSpec, shade, SIDES, type QuadLayout, type QuadParams } from '../kit';
import type { SculptBuilder, V3 } from '../sdf';
import type { IrisSpec } from '../types';

const LEAF_EYE: IrisSpec = { inner: '#f4ffc8', mid: '#7fc84a', outer: '#1f4a1a', pupil: 'round' };
const POISON_EYE: IrisSpec = { inner: '#ffd6ec', mid: '#c13d86', outer: '#3a0f2a', pupil: 'slit' };

function grassColors(body: string, belly: string, sock: string) {
  return { body, dark: shade(body, 0.66), light: shade(body, 1.12), belly, sock, claw: '#f0ead8', liner: '#132a14', mouth: '#3a1a22', nose: '#1a2a1a' };
}

/** Leaf blade at the end of the tail. */
function leafTail(b: SculptBuilder, Lo: QuadLayout, size: number, leaf: string, vein: string) {
  const n = Lo.tailPts.length;
  const q = Lo.tailPts[n - 1];
  const bone = `tail${n - 2}`;
  const tip = add(q, [0, size * 0.8, -size * 0.6]);
  const mid = lerp(q, tip, 0.45);
  const side: V3 = [size * 0.42, 0, 0];
  const o = { bone, color: leaf, k: 0.02, surf: 'leaf' as const, rough: 0.55 };
  b.tri(q, add(mid, side), tip, 0.012, o);
  b.tri(q, add(mid, [-side[0], 0, 0]), tip, 0.012, o);
  b.cone(q, tip, 0.014, 0.004, { ...o, color: vein, k: 0.01 });
}

/** Ear shaped like a leaf blade: two flat halves around a vein, sweeping up and out. */
function leafEar(b: SculptBuilder, base: V3, sx: number, size: number, bone: string, leaf: string, vein: string, inner: string) {
  const tip = add(base, [sx * 0.11 * size, 0.15 * size, -0.07 * size]);
  const mid = lerp(base, tip, 0.45);
  const across: V3 = [sx * -0.03 * size, 0.026 * size, 0.06 * size];
  const o = { bone, color: leaf, k: 0.018, surf: 'leaf' as const, rough: 0.55 };
  b.tri(base, add(mid, across), tip, 0.0105 * size, o);
  b.tri(base, add(mid, [-across[0], -across[1], -across[2]]), tip, 0.0105 * size, o);
  b.cone(base, tip, 0.022 * size, 0.004, { ...o, color: vein, k: 0.014 });
  // paler inner face near the root so the ear reads from the front
  b.ellipsoid(lerp(base, tip, 0.3), [0.02 * size, 0.03 * size, 0.012 * size], { bone, color: inner, k: 0.012, soft: 0.01, surf: 'leaf', rot: [0, sx * 0.4, sx * -0.6] });
}

/** Fawn dapples: pale oval spots in two rows down the back. */
function dapples(b: SculptBuilder, Lo: QuadLayout, color: string, rows: [number, number[]][]) {
  for (const [x, zs] of rows) for (const sx of [1, -1]) for (const z of zs) {
    const y = b.surfaceY(sx * x, z, 2.5, 0.2);
    b.paint([sx * x, y - 0.004, z], [0.019, 0.03, 0.024], color, { soft: 0.005 });
  }
}

/** Top of the back at depth z, a little sunk in so attachments blend into the body. */
const backAt = (b: SculptBuilder, z: number, sink = 0.02): V3 => [0, b.surfaceY(0, z, 2.5, 0.2) - sink, z];

// ------------------------------------------------------------ Sproutling: dappled seedling fawn with a leaf bud on its back
const SPR: QuadParams = {
  legH: 0.34,
  bodyLen: 0.38,
  chest: [0.13, 0.155, 0.165],
  waist: [0.108, 0.122, 0.18],
  hips: [0.122, 0.14, 0.148],
  neck: { len: 0.16, angle: 1.0, r0: 0.092, r1: 0.078 },
  head: { cranium: [0.122, 0.108, 0.122], muzzleLen: 0.07, muzzle: [0.066, 0.042], muzzleDrop: 0.012, cheeks: true, brow: 0.3, eyeR: 0.032, eye: [0.064, 0.022, 0.09], eyeYaw: 0.42, crown: true, noseR: 0.019 },
  leg: { r: 0.048, paw: 'paw', claws: false },
  tail: { pts: [[0, 0, 0], [0, 0.04, -0.07], [0, 0.09, -0.12]], r: [0.04, 0.034, 0.022], colors: ['#62c27c'] },
  colors: grassColors('#62c27c', '#effcdf', '#3c7a4a'),
  surf: 'fur',
};

export const sproutlingSpec = quadSpec(SPR, {
  id: 'sproutling',
  iris: LEAF_EYE,
  material: { sheen: 0.5, sheenColor: '#e8ffd8', glowColor: '#a6ff7a' },
  extras: (b, Lo) => {
    countershade(b, SPR, Lo, '#3f9a5a');
    for (const [s, sx] of SIDES) leafEar(b, Lo.earBase(sx), sx, 1.0, `ear${s}`, '#4fb468', '#2f8a46', '#c8f0b8');
    dapples(b, Lo, '#d8f6c8', [[0.05, [0.12, 0.04, -0.04, -0.12]], [0.09, [0.08, -0.0, -0.08]]]);
    // leafy forelock between the ears
    for (const [dx, dz] of [[0, 0.02], [0.025, -0.005], [-0.025, -0.005]]) b.cone(add(Lo.headC, [dx, SPR.head.cranium[1] * 0.8, dz]), add(Lo.headC, [dx * 1.6, SPR.head.cranium[1] * 1.25, dz - 0.04]), 0.018, 0.004, { bone: 'head', color: '#3fae5a', k: 0.012, surf: 'leaf', rough: 0.55 });
    const base = backAt(b, Lo.chestC[2] - 0.12, 0.005);
    plant(b, base, 'spine', { leaf: '#3fb85a', vein: '#2f9a4a', leaves: 4, size: 0.18, tilt: 0.95, bulb: { color: '#2f9a4a', petals: '#7ee08e', r: 0.05 } });
    leafTail(b, Lo, 0.1, '#3fb85a', '#2f9a4a');
  },
});

// ------------------------------------------------------------ Thornback: lean stalker, thorn rows, moss ruff and a pink flower bulb
const THO: QuadParams = {
  legH: 0.46,
  bodyLen: 0.5,
  chest: [0.15, 0.185, 0.2],
  waist: [0.115, 0.135, 0.21],
  hips: [0.136, 0.158, 0.168],
  neck: { len: 0.24, angle: 0.88, r0: 0.1, r1: 0.078 },
  head: { cranium: [0.112, 0.098, 0.126], muzzleLen: 0.14, muzzle: [0.06, 0.032], muzzleDrop: 0.024, cheeks: true, brow: 0.75, eyeR: 0.026, eye: [0.06, 0.012, 0.092], eyeYaw: 0.42, crown: true, teeth: '#f4f0e0', fangs: true },
  leg: { r: 0.056, paw: 'paw' },
  tail: { pts: [[0, 0, 0], [0, 0.05, -0.12], [0, 0.12, -0.22], [0, 0.2, -0.28]], r: [0.05, 0.05, 0.04, 0.024], colors: ['#3aa864', '#3aa864', '#48b872'], lobes: true },
  colors: grassColors('#3aa864', '#e2f8d4', '#5a3e2a'),
  surf: 'fur',
};

export const thornbackSpec = quadSpec(THO, {
  id: 'thornback',
  iris: LEAF_EYE,
  material: { sheen: 0.45, sheenColor: '#d2f7c4', glowColor: '#ff8ab8' },
  extras: (b, Lo) => {
    countershade(b, THO, Lo, '#1f7444');
    for (const [s, sx] of SIDES) leafEar(b, Lo.earBase(sx), sx, 1.2, `ear${s}`, '#2f9a4a', '#1f6a34', '#b8ecaa');
    // moss ruff around the neck
    mane(b, add(Lo.neckBase, [0, 0.04, 0.02]), 0.09, 'neck', '#2f8a46', 12, 0, 0.065);
    const base = backAt(b, Lo.chestC[2] - 0.16, 0.005);
    plant(b, base, 'spine', { leaf: '#2f9a4a', vein: '#1f7a38', leaves: 5, size: 0.25, tilt: 0.6, bulb: { color: '#e65d8f', petals: '#ff8ab8', r: 0.08 } });
    dorsal(b, Lo.hipC[2] + 0.04, Lo.tailPts[2][2], 5, (z) => (z > Lo.hipC[2] ? 'root' : z > Lo.tailPts[1][2] ? 'tail0' : 'tail1'), { color: '#5a3e2a', size: 0.04, shape: 'spike', surf: 'shell' });
    // thorns on shoulders and haunches
    for (const sx of [1, -1]) {
      b.cone([sx * 0.12, Lo.by + 0.11, Lo.chestC[2]], [sx * 0.19, Lo.by + 0.2, Lo.chestC[2] - 0.06], 0.02, 0.003, { bone: 'chest', color: '#5a3e2a', k: 0.012, surf: 'shell', rough: 0.4 });
      b.cone([sx * 0.12, Lo.by + 0.1, Lo.hipC[2]], [sx * 0.18, Lo.by + 0.18, Lo.hipC[2] - 0.08], 0.018, 0.003, { bone: 'root', color: '#5a3e2a', k: 0.012, surf: 'shell', rough: 0.4 });
    }
    dapples(b, Lo, '#a8e49a', [[0.08, [0.16, 0.06, -0.08, -0.18]]]);
    leafTail(b, Lo, 0.14, '#2f9a4a', '#1f7a38');
  },
  requiredBones: ['tail2'],
});

// ------------------------------------------------------------ Verdantusk: heavy tusked canopy beast with leafy antlers
const VER: QuadParams = {
  legH: 0.52,
  bodyLen: 0.62,
  chest: [0.2, 0.235, 0.245],
  waist: [0.152, 0.172, 0.25],
  hips: [0.172, 0.195, 0.2],
  neck: { len: 0.24, angle: 0.62, r0: 0.14, r1: 0.1 },
  head: { cranium: [0.13, 0.11, 0.138], muzzleLen: 0.18, muzzle: [0.08, 0.052], muzzleDrop: 0.04, jawR: 0.062, cheeks: true, brow: 1, eyeR: 0.025, eye: [0.072, 0.03, 0.086], eyeYaw: 0.5, crown: true },
  leg: { r: 0.076, paw: 'paw' },
  tail: { pts: [[0, 0, 0], [0, 0.04, -0.11], [0, 0.1, -0.2], [0, 0.16, -0.26]], r: [0.06, 0.052, 0.038, 0.022], colors: ['#2a8a52', '#2a8a52', '#3a9a5e'], lobes: true },
  colors: grassColors('#2a8a52', '#d4efc0', '#4a3426'),
  surf: 'fur',
};

export const verdantuskSpec = quadSpec(VER, {
  id: 'verdantusk',
  cell: 0.0125,
  iris: POISON_EYE,
  material: { sheen: 0.35, sheenColor: '#c4ecb0', glowColor: '#ff5ab0' },
  extras: (b, Lo) => {
    countershade(b, VER, Lo, '#175a36');
    for (const [s, sx] of SIDES) {
      ear(b, 'pointy', Lo.earBase(sx), sx, 0.95, `ear${s}`, { outer: '#2a8a52', inner: '#a8dc98', tip: '#1a5a34' });
      // tusks curve forward and up out of the jaw
      horn(b, add(Lo.muzzleB, [sx * 0.05, -0.07, -0.06]), [sx * 0.3, -0.2, 1], [sx * 0.15, 1, 0.3], 0.18, 0.025, 'jaw', '#f2ecd8', '#fffaf0', 4);
      // branching bark antlers with leaves at the tines
      const bark = { bone: 'head', color: '#4a3426', surf: 'rock' as const, rough: 0.8 };
      const a0 = add(Lo.hornBase(sx), [0, -0.01, 0]);
      const a1: V3 = add(a0, [sx * 0.06, 0.12, -0.04]);
      const a2: V3 = add(a1, [sx * 0.08, 0.09, -0.09]);
      const t1: V3 = add(a1, [sx * 0.02, 0.1, 0.05]);
      b.cone(a0, a1, 0.026, 0.018, { ...bark, k: 0.014 });
      b.cone(a1, a2, 0.018, 0.009, { ...bark, k: 0.006 });
      b.cone(a1, t1, 0.014, 0.007, { ...bark, k: 0.006 });
      for (const [tip, dir] of [[a2, [sx * 0.7, 0.3, -0.5]], [t1, [sx * 0.3, 0.6, 0.6]]] as [V3, V3][]) {
        const end = add(tip, [dir[0] * 0.08, dir[1] * 0.08, dir[2] * 0.08]);
        const side: V3 = [0, 0.014, 0.022];
        const lo = { bone: 'head', color: '#3fae5a', k: 0.01, surf: 'leaf' as const, rough: 0.55 };
        b.tri(tip, add(lerp(tip, end, 0.5), side), end, 0.009, lo);
        b.tri(tip, add(lerp(tip, end, 0.5), [-side[0], -side[1], -side[2]]), end, 0.009, lo);
        b.cone(tip, end, 0.008, 0.003, { ...lo, color: '#1f7a40', k: 0.006 });
      }
    }
    // moss beard under the jaw and a mossy mane
    for (const dx of [-0.025, 0, 0.025]) b.cone(add(Lo.jawA, [dx, -0.02, 0.02]), add(Lo.jawA, [dx * 1.4, -0.09, -0.01]), 0.022, 0.005, { bone: 'jaw', color: '#1f6a3a', k: 0.015, soft: 0.01 });
    mane(b, add(Lo.neckBase, [0, 0.06, 0.03]), 0.12, 'neck', '#1f6a3a', 14, 0, 0.08);
    const base = backAt(b, Lo.chestC[2] - 0.2, 0.03);
    plant(b, base, 'spine', { leaf: '#1f7a40', vein: '#155c2e', leaves: 7, size: 0.27, tilt: 0.45, bulb: { color: '#c13d86', petals: '#e86aa8', r: 0.085 } });
    dorsal(b, Lo.hipC[2] - 0.02, Lo.tailPts[2][2], 5, (z) => (z > Lo.hipC[2] - 0.08 ? 'root' : 'tail0'), { color: '#c13d86', size: 0.045, shape: 'spike', surf: 'shell' });
    // poison blotches on the flanks
    for (const sx of [1, -1]) for (const [y, z, q] of [[0.02, 0.14, 1], [-0.04, 0.06, 0.6], [0.0, -0.04, 1.1], [0.06, -0.14, 0.7], [-0.02, -0.22, 0.9]]) b.paint([sx * 0.17, Lo.by + y, z], [0.07, 0.032 * q, 0.044 * q], '#b03a86', { soft: 0.008 });
    leafTail(b, Lo, 0.14, '#1f7a40', '#155c2e');
  },
});
