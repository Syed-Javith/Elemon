// Fire family: Blazefang (Emberkit's evolution), Infernox (winged fire dragon) and Cindhound (ember hound).
import { add, dorsal, ear, horn, licks, mane, membraneWing, mx, quadSpec, shade, SIDES, tailTip, wingLayout, type QuadParams } from '../kit';
import type { IrisSpec } from '../types';

const AMBER: IrisSpec = { inner: '#ffe28a', mid: '#ffb33a', outer: '#7a2e0a', pupil: 'slit' };
const EMBER: IrisSpec = { inner: '#fff0a0', mid: '#ff7a1a', outer: '#7a1a00', pupil: 'slit' };

function fireColors(body: string, belly: string) {
  return { body, dark: shade(body, 0.7), light: shade(body, 1.18), belly, sock: '#3a160d', claw: '#e2d6bf', liner: '#2a0e08', mouth: '#4a1414', nose: '#1b1111' };
}

// ------------------------------------------------------------ Blazefang: lean, larger fox-dragon
const BLAZE: QuadParams = {
  legH: 0.5,
  bodyLen: 0.5,
  chest: [0.158, 0.2, 0.21],
  waist: [0.118, 0.13, 0.22],
  hips: [0.14, 0.162, 0.17],
  neck: { len: 0.27, angle: 0.85, r0: 0.105, r1: 0.08 },
  head: { cranium: [0.115, 0.1, 0.13], muzzleLen: 0.18, muzzle: [0.062, 0.03], muzzleDrop: 0.03, cheeks: true, brow: 0.8, eyeR: 0.026, eye: [0.06, 0.01, 0.094], eyeYaw: 0.4, teeth: '#f4ecd8', fangs: true },
  leg: { r: 0.06, paw: 'paw' },
  tail: {
    pts: [[0, 0, 0], [0, 0.06, -0.16], [0, 0.18, -0.32], [0, 0.36, -0.42], [0, 0.55, -0.44], [0, 0.68, -0.4]],
    r: [0.045, 0.085, 0.115, 0.118, 0.09, 0.04],
    colors: ['#e8582a', '#e8582a', '#f27a3a', '#f59a34', '#ffc14d'],
    glow: [0, 0, 0, 0.15, 0.55],
    lobes: true,
  },
  colors: fireColors('#e8582a', '#ffd08a'),
  surf: 'fur',
};

export const blazefangSpec = quadSpec(BLAZE, {
  id: 'blazefang',
  iris: AMBER,
  material: { sheen: 0.6, sheenColor: '#ffb07a', glowColor: '#ff8a1e' },
  extras: (b, Lo) => {
    for (const [s, sx] of SIDES) {
      ear(b, 'pointy', Lo.earBase(sx), sx, 1.15, `ear${s}`, { outer: BLAZE.colors.body, inner: '#f2c3a2', tip: '#3a160d' });
      horn(b, Lo.hornBase(sx), [sx * 0.12, 0.75, -0.5], [sx * 0.1, -0.05, -1], 0.21, 0.025, 'head', '#3a2e2a', '#e8d8b8');
    }
    mane(b, add(Lo.neckBase, [0, 0.05, 0.02]), 0.095, 'neck', '#ff9a2a', 14, 0.4, 0.075);
    dorsal(b, Lo.chestC[2] - 0.05, Lo.hipC[2] + 0.02, 5, (z) => (z > 0 ? 'chest' : 'root'), { color: '#9a2a12', size: 0.045, shape: 'spike' });
    const t = tailTip(Lo, 0);
    licks(b, add(t.pos, [0, -0.02, 0]), [[0.05, 0.16, 0.03], [-0.055, 0.14, 0.02], [0, 0.2, -0.05], [0.02, 0.12, 0.06]], 0.055, t.bone, '#ffe08a');
  },
  accessories: (Lo) => [{ type: 'flame', ...tailTip(Lo, 0.08), scale: 1.6 }],
  requiredBones: ['tail4'],
});

// ------------------------------------------------------------ Infernox: heavy winged fire dragon
const INF_COL = { ...fireColors('#c9341f', '#ffc070'), sock: '#5a1a10', claw: '#2a2220' };
const INF: QuadParams = {
  legH: 0.48,
  bodyLen: 0.56,
  chest: [0.2, 0.235, 0.24],
  waist: [0.15, 0.16, 0.24],
  hips: [0.16, 0.18, 0.19],
  neck: { len: 0.32, angle: 0.92, r0: 0.13, r1: 0.085 },
  head: { cranium: [0.11, 0.095, 0.13], muzzleLen: 0.21, muzzle: [0.07, 0.042], muzzleDrop: 0.02, brow: 1, eyeR: 0.024, eye: [0.068, 0.028, 0.08], eyeYaw: 0.55, teeth: '#f4ecd8', fangs: true, crown: true },
  leg: { r: 0.07, paw: 'paw' },
  tail: {
    pts: [[0, 0, 0], [0, 0.02, -0.2], [0, 0.06, -0.42], [0, 0.14, -0.62], [0, 0.26, -0.78], [0, 0.38, -0.86]],
    r: [0.095, 0.08, 0.06, 0.045, 0.03, 0.02],
    colors: ['#c9341f'],
    surf: 'scale',
  },
  colors: INF_COL,
  surf: 'scale',
  socks: false,
};

export const infernoxSpec = quadSpec(INF, {
  id: 'infernox',
  cell: 0.0135,
  iris: EMBER,
  material: { sheen: 0.15, sheenColor: '#ff9a6a', glowColor: '#ff6a1e', clearcoat: 0.25 },
  bones: (b, Lo) => {
    for (const [s, sx] of SIDES) {
      const sh = Lo.shoulderTop(sx);
      b.bone(`wing${s}`, 'chest', sh).bone(`wing${s}2`, `wing${s}`, wingLayout(sh, sx, 0.7).wrist);
    }
  },
  extras: (b, Lo) => {
    for (const [s, sx] of SIDES) {
      membraneWing(b, s, Lo.shoulderTop(sx), [sx * 0.08, Lo.by + 0.14, Lo.hipC[2] + 0.05], 0.7, { bone: '#a82a18', membrane: '#e2652a', claw: '#2a2220' });
      horn(b, Lo.hornBase(sx), [sx * 0.2, 0.5, -0.7], [sx * 0.15, -0.2, -1], 0.22, 0.026, 'head', '#3a2e2a', '#ffd23d');
      horn(b, add(Lo.hornBase(sx), [sx * 0.04, -0.045, -0.01]), [sx * 0.6, 0.2, -0.5], [sx * 0.4, -0.3, -0.8], 0.11, 0.016, 'head', '#3a2e2a', '#ffd23d', 3);
      // cheek frills
      b.cone(add(Lo.headC, [sx * 0.09, -0.03, -0.02]), add(Lo.headC, [sx * 0.16, -0.01, -0.1]), 0.025, 0.004, { bone: 'head', color: '#ffd23d', k: 0.02, surf: 'scale', flat: { n: [0, 1, 0], f: 2 } });
    }
    // belly plates
    for (let i = 0; i < 6; i++) {
      const z = Lo.chestC[2] + 0.12 - i * 0.09;
      b.ellipsoid([0, Lo.by - 0.16 + i * 0.008, z], [0.085, 0.022, 0.048], { bone: i < 3 ? 'chest' : 'spine', color: '#ffc070', k: 0.03, surf: 'shell', rough: 0.4, soft: 0.01 });
    }
    dorsal(b, Lo.neckTop[2] - 0.05, Lo.hipC[2] - 0.05, 7, (z) => (z > Lo.chestC[2] ? 'neck' : z > 0 ? 'chest' : 'root'), { color: '#ffd23d', size: 0.05, shape: 'spike', surf: 'shell' });
    dorsal(b, Lo.tailPts[1][2], Lo.tailPts[3][2], 3, () => 'tail1', { color: '#ffd23d', size: 0.035, shape: 'spike', surf: 'shell' });
  },
  accessories: (Lo) => [{ type: 'flame', ...tailTip(Lo, 0.02), scale: 1.9 }],
  requiredBones: ['wingL', 'wingL2', 'wingR2', 'tail4'],
});

// ------------------------------------------------------------ Cindhound: dark hound with an ember mane
const CIND: QuadParams = {
  legH: 0.5,
  bodyLen: 0.5,
  chest: [0.155, 0.2, 0.2],
  waist: [0.105, 0.12, 0.21],
  hips: [0.13, 0.15, 0.16],
  neck: { len: 0.25, angle: 0.75, r0: 0.1, r1: 0.08 },
  head: { cranium: [0.11, 0.1, 0.13], muzzleLen: 0.19, muzzle: [0.06, 0.034], muzzleDrop: 0.02, brow: 1, eyeR: 0.023, eye: [0.06, 0.022, 0.09], eyeYaw: 0.42, teeth: '#f0e6d0', fangs: true },
  leg: { r: 0.058, paw: 'paw' },
  tail: {
    pts: [[0, 0, 0], [0, 0.08, -0.14], [0, 0.2, -0.26], [0, 0.34, -0.33], [0, 0.46, -0.34]],
    r: [0.04, 0.05, 0.05, 0.045, 0.03],
    colors: ['#3b2b2b', '#3b2b2b', '#5a2a1a', '#ff5a1f'],
    glow: [0, 0, 0.2, 0.6],
  },
  colors: { body: '#3b2b2b', dark: '#241a1a', light: '#4d3a36', belly: '#ff9b4a', sock: '#1c1414', claw: '#d8ccb8', liner: '#120808', mouth: '#5a1010', nose: '#0e0a0a' },
  surf: 'fur',
};

export const cindhoundSpec = quadSpec(CIND, {
  id: 'cindhound',
  iris: EMBER,
  lidColor: '#3b2b2b',
  material: { sheen: 0.5, sheenColor: '#ff8a5a', glowColor: '#ff6a1e' },
  extras: (b, Lo) => {
    for (const [s, sx] of SIDES) {
      ear(b, 'pointy', Lo.earBase(sx), sx, 1.25, `ear${s}`, { outer: '#3b2b2b', inner: '#ff7a3a', tip: '#ff5a1f' });
      // glowing ember spots on the flanks
      for (const [y, z] of [[0, 0.05], [-0.04, -0.08], [0.03, -0.17]]) b.ellipsoid(mx([0.11, Lo.by + y, z], sx), [0.012, 0.02, 0.03], { bone: 'spine', color: '#ff7a2a', k: 0.012, glow: 0.8, soft: 0.01 });
    }
    mane(b, add(Lo.neckBase, [0, 0.06, 0.03]), 0.105, 'neck', '#ff5a1f', 13, 0.7, 0.11);
    mane(b, add(Lo.neckTop, [0, 0.0, -0.03]), 0.08, 'neck', '#ff7a2a', 9, 0.6, 0.07);
    // glowing underside
    b.ellipsoid([0, Lo.by - 0.11, 0.02], [0.07, 0.03, 0.18], { bone: 'spine', color: '#ff8a3a', k: 0.04, glow: 0.35, soft: 0.02 });
  },
  accessories: (Lo) => [{ type: 'flame', ...tailTip(Lo, 0.02), scale: 1.25 }],
  requiredBones: ['tail3'],
});
