// Wild quadrupeds: Gnawrat (lanky rodent) and Sparkit (electric fox-cat with a bolt tail).
import { add, countershade, ear, lerp, mx, quadSpec, SIDES, tailTip, type QuadParams } from '../kit';
import type { V3 } from '../sdf';
import type { IrisSpec } from '../types';

// ------------------------------------------------------------ Gnawrat: big round ears, buck teeth, long thin tail
const GNAW: QuadParams = {
  legH: 0.31,
  bodyLen: 0.34,
  chest: [0.122, 0.14, 0.15],
  waist: [0.112, 0.125, 0.16],
  hips: [0.155, 0.165, 0.16],
  neck: { len: 0.1, angle: 0.55, r0: 0.09, r1: 0.075 },
  head: { cranium: [0.125, 0.11, 0.13], muzzleLen: 0.12, muzzle: [0.06, 0.028], muzzleDrop: 0.02, cheeks: true, brow: 0.5, eyeR: 0.027, eye: [0.07, 0.026, 0.09], eyeYaw: 0.55, crown: true, nose: '#e88aa8', noseR: 0.02, teeth: '#fff4d8' },
  leg: { r: 0.05, paw: 'paw' },
  tail: {
    pts: [[0, 0, 0], [0, 0.0, -0.13], [0, 0.04, -0.26], [0, 0.12, -0.37], [0, 0.24, -0.42], [0, 0.34, -0.4]],
    r: [0.042, 0.03, 0.025, 0.022, 0.02, 0.018],
    colors: ['#c99ab0', '#e8a8c0'],
  },
  colors: { body: '#9c7bb8', dark: '#6b4f85', light: '#b49ccb', belly: '#efe2f7', sock: '#e8a8c0', claw: '#f4ecf0', liner: '#2a1a33', mouth: '#4a1a33', nose: '#e88aa8' },
  surf: 'fur',
};

export const gnawratSpec = quadSpec(GNAW, {
  id: 'gnawrat',
  iris: { inner: '#5a3a1a', mid: '#2a1a0e', outer: '#0e0806', pupil: 'round' },
  material: { sheen: 0.6, sheenColor: '#efe2f7', glowColor: '#ffffff' },
  extras: (b, Lo) => {
    for (const [s, sx] of SIDES) ear(b, 'round', add(Lo.earBase(sx), [sx * 0.01, 0.0, -0.01]), sx, 1.75, `ear${s}`, { outer: '#9c7bb8', inner: '#e8a8c0' });
    // whisker pads
    for (const sx of [1, -1]) b.ellipsoid(add(Lo.muzzleB, [sx * 0.025, -0.008, 0.0]), [0.025, 0.022, 0.028], { bone: 'head', color: '#efe2f7', k: 0.02, soft: 0.012 });
    // deep plum back with paler bands, a dark eye mask and a white chest
    countershade(b, GNAW, Lo, '#5c4080');
    for (let i = 0; i < 4; i++) {
      const z = Lo.chestC[2] - 0.01 - i * 0.095;
      for (const sx of [1, -1]) b.paint([sx * 0.085, Lo.by + 0.07, z], [0.09, 0.085, 0.014], '#4a3268', { soft: 0.007, rot: [0.3, 0, 0] });
    }
    for (const sx of [1, -1]) b.paint(add(Lo.headC, [sx * 0.075, 0.018, 0.085]), [0.05, 0.036, 0.06], '#4a3268', { soft: 0.01, rot: [0, 0, sx * -0.3] });
    b.paint(add(Lo.chestC, [0, -0.04, 0.13]), [0.075, 0.1, 0.07], '#f4eafa', { soft: 0.02 });
    // chunky forelock
    for (const [dx, l] of [[0, 0.1], [0.03, 0.075], [-0.03, 0.075]]) b.cone(add(Lo.headC, [dx, 0.08, 0.045]), add(Lo.headC, [dx * 1.9, 0.1 + l * 0.65, 0.045 - l]), 0.036, 0.009, { bone: 'head', color: '#5c4080', k: 0.015, soft: 0.01 });
    // rings down the bare tail
    for (let i = 1; i < 5; i++) b.paint(Lo.tailPts[i], [0.05, 0.014, 0.05], '#b0668a', { soft: 0.005, rot: [i < 3 ? 1.3 : 0.4, 0, 0] });
    // shaggy hip tuft
    b.ellipsoid([0, Lo.by + 0.1, Lo.hipC[2] + 0.02], [0.08, 0.05, 0.1], { bone: 'root', color: '#6b4f85', k: 0.05, soft: 0.03 });
  },
});

// ------------------------------------------------------------ Sparkit: electric fox-cat, dark stripes, zig-zag bolt tail
const BOLT: V3[] = [[0, 0, 0], [0, 0.11, -0.1], [0, 0.15, -0.04], [0, 0.29, -0.17], [0, 0.32, -0.09], [0, 0.48, -0.24]];
const SPARK: QuadParams = {
  legH: 0.36,
  bodyLen: 0.36,
  chest: [0.13, 0.15, 0.16],
  waist: [0.105, 0.12, 0.18],
  hips: [0.125, 0.14, 0.14],
  neck: { len: 0.15, angle: 0.95, r0: 0.085, r1: 0.075 },
  head: { cranium: [0.12, 0.11, 0.12], muzzleLen: 0.08, muzzle: [0.058, 0.032], muzzleDrop: 0.015, cheeks: true, brow: 0.6, eyeR: 0.031, eye: [0.066, 0.02, 0.085], eyeYaw: 0.42 },
  leg: { r: 0.048, paw: 'paw' },
  tail: { pts: BOLT, r: [0.035, 0.03, 0.03, 0.03, 0.03, 0.02], colors: ['#ffd84a'] },
  colors: { body: '#ffd84a', dark: '#e0b030', light: '#ffe680', belly: '#fff6c8', sock: '#3a3a52', claw: '#f4f0e0', liner: '#1a1a26', mouth: '#4a2a1a', nose: '#2a2a3a' },
  surf: 'fur',
};

const CYAN_SLIT: IrisSpec = { inner: '#e6ffff', mid: '#3ad8ff', outer: '#0a3a5a', pupil: 'slit' };

export const sparkitSpec = quadSpec(SPARK, {
  id: 'sparkit',
  iris: CYAN_SLIT,
  material: { sheen: 0.55, sheenColor: '#fff2a0', glowColor: '#7fe8ff' },
  extras: (b, Lo) => {
    for (const [s, sx] of SIDES) ear(b, 'pointy', Lo.earBase(sx), sx, 1.35, `ear${s}`, { outer: '#ffd84a', inner: '#fff0b0', tip: '#3a3a52' });
    // dark stripes wrapping the back
    for (let i = 0; i < 3; i++) {
      const z = Lo.hipC[2] + 0.04 + i * 0.09;
      for (const sx of [1, -1]) b.paint([sx * 0.075, Lo.by + 0.09, z], [0.085, 0.085 - i * 0.006, 0.017], '#3a3a52', { soft: 0.006, rot: [0.35, 0, 0] });
    }
    // forehead stripe
    b.cone(add(Lo.headC, [0, 0.09, 0.04]), add(Lo.headC, [0, 0.11, -0.05]), 0.014, 0.004, { bone: 'head', color: '#3a3a52', k: 0.01, soft: 0.006 });
    // flattened bolt tail over the thin tail chain (sideways-flat, sharp turns)
    const P = Lo.tailPts;
    const R = [0.03, 0.05, 0.055, 0.06, 0.065, 0.012];
    for (let i = 0; i < P.length - 1; i++) {
      const bone = `tail${Math.min(i, P.length - 2)}`;
      b.cone(P[i], P[i + 1], R[i], R[i + 1], { bone, color: i >= 3 ? '#ffe680' : '#ffd84a', k: 0.012, flat: { n: [1, 0, 0], f: 2.4 }, glow: i >= 4 ? 0.25 : 0 });
    }
    // dark bolt root band
    b.ellipsoid(lerp(P[0], P[1], 0.5), [0.035, 0.035, 0.035], { bone: 'tail0', color: '#3a3a52', k: 0.015, soft: 0.01 });
  },
  accessories: (Lo) => [{ type: 'sparks', ...tailTip(Lo, 0.0), radius: 0.12, color: '#9ff0ff' }],
  requiredBones: ['tail4'],
});
