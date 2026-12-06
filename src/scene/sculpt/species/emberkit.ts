// Emberkit, the fire fox-dragon: anatomy as blended volumes on a 26-bone quadruped rig.
// Model space: metres-ish, +Z forward (nose), +Y up, feet on y = 0. Rescaled to speciesHeight at runtime.
import { SculptBuilder, type V3 } from '../sdf';
import type { IrisSpec, SculptSpec } from '../types';

export const AMBER_SLIT: IrisSpec = { inner: '#ffe28a', mid: '#ffb33a', outer: '#7a2e0a', pupil: 'slit' };

export const EMBERKIT_PALETTE = {
  fur: '#e0521d',
  furDark: '#a8301a',
  furLight: '#ee7a32',
  cream: '#f6e4c6',
  sock: '#41190f',
  earInner: '#f2c3a2',
  nose: '#1b1111',
  mouth: '#4a1414',
  liner: '#2e100b',
  horn: '#3a2e2a',
  hornTip: '#d8c7a8',
  claw: '#d9ccb4',
  scale: '#8f2412',
  tailMid: '#f39233',
  tailTip: '#ffc14d',
  flameTip: '#ffe08a',
} as const;

/** Points other meshes attach to (eyes, eyelids, flame), in model space with their bone. */
export const EMBERKIT_ANCHORS = {
  eyeL: { bone: 'head', pos: [0.058, 0.742, 0.548] as V3, yaw: 0.42, pitch: -0.06, radius: 0.027 },
  eyeR: { bone: 'head', pos: [-0.058, 0.742, 0.548] as V3, yaw: -0.42, pitch: -0.06, radius: 0.027 },
  flame: { bone: 'tail4', pos: [0, 1.12, -0.775] as V3 },
} as const;

const mirror = (p: V3): V3 => [-p[0], p[1], p[2]];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function buildEmberkit(cell = 0.011): SculptBuilder {
  const C = EMBERKIT_PALETTE;
  const b = new SculptBuilder(cell * 3);

  // ------------------------------------------------------------ skeleton
  b.bone('root', null, [0, 0.44, -0.2])
    .bone('spine', 'root', [0, 0.45, 0])
    .bone('chest', 'spine', [0, 0.46, 0.18])
    .bone('neck', 'chest', [0, 0.53, 0.31])
    .bone('head', 'neck', [0, 0.7, 0.44])
    .bone('jaw', 'head', [0, 0.662, 0.515])
    .bone('earL', 'head', [0.072, 0.795, 0.448])
    .bone('earR', 'head', [-0.072, 0.795, 0.448]);
  for (const [s, sx] of [['L', 1], ['R', -1]] as const) {
    b.bone(`sh${s}`, 'chest', [sx * 0.092, 0.43, 0.21])
      .bone(`el${s}`, `sh${s}`, [sx * 0.09, 0.25, 0.19])
      .bone(`wr${s}`, `el${s}`, [sx * 0.087, 0.075, 0.215])
      .bone(`hip${s}`, 'root', [sx * 0.1, 0.42, -0.25])
      .bone(`kn${s}`, `hip${s}`, [sx * 0.104, 0.25, -0.17])
      .bone(`ho${s}`, `kn${s}`, [sx * 0.1, 0.12, -0.29]);
  }
  const TAIL: { p: V3; r: number }[] = [
    { p: [0, 0.475, -0.35], r: 0.042 },
    { p: [0, 0.545, -0.5], r: 0.08 },
    { p: [0, 0.665, -0.655], r: 0.108 },
    { p: [0, 0.82, -0.765], r: 0.112 },
    { p: [0, 0.98, -0.805], r: 0.088 },
    { p: [0, 1.09, -0.78], r: 0.04 },
  ];
  b.bone('tail0', 'root', TAIL[0].p);
  for (let i = 1; i < 5; i++) b.bone(`tail${i}`, `tail${i - 1}`, TAIL[i].p);

  // ------------------------------------------------------------ torso
  b.ellipsoid([0, 0.44, 0.165], [0.148, 0.188, 0.19], { bone: 'chest', color: C.fur, k: 0 });
  b.ellipsoid([0, 0.465, -0.04], [0.118, 0.128, 0.2], { bone: 'spine', color: C.fur, k: 0.09 });
  b.ellipsoid([0, 0.455, -0.24], [0.135, 0.158, 0.165], { bone: 'root', color: C.fur, k: 0.09 });
  // darker saddle along the back
  b.ellipsoid([0, 0.535, -0.02], [0.085, 0.075, 0.33], { bone: 'spine', color: C.furDark, k: 0.07, soft: 0.03 });
  // lighter flanks
  for (const sx of [1, -1]) b.ellipsoid([sx * 0.07, 0.43, -0.06], [0.07, 0.11, 0.24], { bone: 'spine', color: C.furLight, k: 0.08, soft: 0.03 });
  // cream belly and chest ruff
  b.ellipsoid([0, 0.37, 0.04], [0.09, 0.075, 0.2], { bone: 'spine', color: C.cream, k: 0.07, soft: 0.02 });
  b.ellipsoid([0, 0.415, 0.3], [0.085, 0.11, 0.075], { bone: 'chest', color: C.cream, k: 0.08, soft: 0.014 });
  b.ellipsoid([0, 0.335, 0.25], [0.078, 0.07, 0.08], { bone: 'chest', color: C.cream, k: 0.07, soft: 0.02 });
  // ruff tufts give the chest a fluffy, non-ellipsoid silhouette
  for (const [x, y, z] of [[0.045, 0.36, 0.34], [-0.045, 0.36, 0.34], [0, 0.31, 0.31]] as V3[])
    b.ellipsoid([x, y, z], [0.033, 0.042, 0.038], { bone: 'chest', color: C.cream, k: 0.035, rot: [0.5, x * 4, 0], soft: 0.01 });
  for (const sx of [1, -1]) b.ellipsoid([sx * 0.075, 0.47, 0.32], [0.035, 0.045, 0.04], { bone: 'chest', color: C.fur, k: 0.035, rot: [0.5, sx * 0.3, 0] });

  // ------------------------------------------------------------ neck
  b.cone([0, 0.5, 0.26], [0, 0.675, 0.42], 0.098, 0.074, { bone: 'neck', color: C.fur, k: 0.08 });
  b.ellipsoid([0, 0.56, 0.385], [0.05, 0.065, 0.05], { bone: 'neck', color: C.cream, k: 0.06, soft: 0.014 });

  // ------------------------------------------------------------ head
  b.ellipsoid([0, 0.738, 0.462], [0.112, 0.1, 0.118], { bone: 'head', color: C.fur, k: 0.06 });
  b.ellipsoid([0, 0.775, 0.47], [0.075, 0.05, 0.085], { bone: 'head', color: C.furDark, k: 0.05, soft: 0.025 }); // darker crown
  for (const sx of [1, -1]) {
    b.ellipsoid([sx * 0.074, 0.682, 0.49], [0.06, 0.05, 0.068], { bone: 'head', color: C.cream, k: 0.05, soft: 0.01 }); // cheek
    b.ellipsoid([sx * 0.112, 0.668, 0.448], [0.038, 0.042, 0.05], { bone: 'head', color: C.cream, k: 0.035, rot: [0, sx * 0.5, sx * 0.5] }); // cheek tuft
    b.ellipsoid([sx * 0.128, 0.645, 0.42], [0.022, 0.028, 0.035], { bone: 'head', color: C.cream, k: 0.025, rot: [0, sx * 0.7, sx * 0.9] });
  }
  // muzzle
  b.cone([0, 0.712, 0.535], [0, 0.688, 0.678], 0.058, 0.032, { bone: 'head', color: C.fur, k: 0.05 });
  for (const sx of [1, -1]) b.ellipsoid([sx * 0.028, 0.676, 0.6], [0.032, 0.026, 0.07], { bone: 'head', color: C.cream, k: 0.03, soft: 0.012 });
  // brow ridges
  for (const sx of [1, -1]) b.ellipsoid([sx * 0.052, 0.772, 0.54], [0.038, 0.02, 0.032], { bone: 'head', color: C.furDark, k: 0.03, rot: [0, 0, sx * -0.25] });
  // nose
  b.ellipsoid([0, 0.697, 0.708], [0.023, 0.017, 0.018], { bone: 'head', color: C.nose, k: 0.012, rough: 0.28, soft: 0.004 });
  // lower jaw (own bone so the mouth can open)
  b.cone([0, 0.656, 0.52], [0, 0.662, 0.638], 0.04, 0.017, { bone: 'jaw', color: C.cream, k: 0.03, soft: 0.01 });
  b.ellipsoid([0, 0.648, 0.588], [0.024, 0.015, 0.034], { bone: 'jaw', color: C.cream, k: 0.03 });

  // ------------------------------------------------------------ ears
  for (const [s, sx] of [['L', 1], ['R', -1]] as const) {
    const n: V3 = [sx * 0.25, 0.1, 1];
    b.cone([sx * 0.068, 0.79, 0.445], [sx * 0.122, 0.975, 0.412], 0.05, 0.006, { bone: `ear${s}`, color: C.fur, k: 0.035, flat: { n, f: 2.3 } });
    b.ellipsoid([sx * 0.116, 0.948, 0.415], [0.02, 0.036, 0.012], { bone: `ear${s}`, color: C.sock, k: 0.012, soft: 0.012, rot: [0, 0, sx * -0.28] });
  }

  // ------------------------------------------------------------ horns (curve up and back)
  for (const sx of [1, -1]) {
    const h0: V3 = [sx * 0.044, 0.812, 0.432], h1: V3 = [sx * 0.054, 0.872, 0.39], h2: V3 = [sx * 0.062, 0.9, 0.338], h3: V3 = [sx * 0.066, 0.898, 0.29];
    b.cone(h0, h1, 0.021, 0.016, { bone: 'head', color: C.horn, k: 0.014, rough: 0.42, soft: 0.006 });
    b.cone(h1, h2, 0.016, 0.011, { bone: 'head', color: C.horn, k: 0.004, rough: 0.4 });
    b.cone(h2, h3, 0.011, 0.003, { bone: 'head', color: C.hornTip, k: 0.004, rough: 0.35, soft: 0.012 });
  }

  // ------------------------------------------------------------ legs
  for (const [s, sx] of [['L', 1], ['R', -1]] as const) {
    const X = (x: number) => sx * x;
    // front
    b.ellipsoid([X(0.098), 0.385, 0.2], [0.06, 0.1, 0.075], { bone: `sh${s}`, color: C.fur, k: 0.06 }); // shoulder mass
    b.cone([X(0.092), 0.43, 0.21], [X(0.09), 0.25, 0.19], 0.058, 0.04, { bone: `sh${s}`, color: C.fur, k: 0.05 });
    b.cone([X(0.09), 0.25, 0.19], [X(0.087), 0.075, 0.215], 0.038, 0.027, { bone: `el${s}`, color: C.sock, k: 0.025, soft: 0.035 });
    paw(b, [X(0.087), 0.03, 0.245], sx, `wr${s}`, 0.29);
    // hind
    b.ellipsoid([X(0.104), 0.385, -0.235], [0.064, 0.108, 0.098], { bone: `hip${s}`, color: C.fur, k: 0.06 }); // haunch
    b.cone([X(0.104), 0.42, -0.25], [X(0.104), 0.25, -0.17], 0.058, 0.04, { bone: `hip${s}`, color: C.fur, k: 0.05 });
    b.cone([X(0.104), 0.25, -0.17], [X(0.1), 0.12, -0.29], 0.037, 0.026, { bone: `kn${s}`, color: C.fur, k: 0.03 });
    b.cone([X(0.1), 0.12, -0.29], [X(0.098), 0.04, -0.235], 0.026, 0.024, { bone: `ho${s}`, color: C.sock, k: 0.025, soft: 0.03 });
    paw(b, [X(0.098), 0.028, -0.212], sx, `ho${s}`, -0.167);
  }

  // ------------------------------------------------------------ tail: bushy, with a flame-shaped tip
  const tailColors = [C.fur, C.fur, C.furLight, C.tailMid, C.tailTip];
  const tailGlow = [0, 0, 0, 0.15, 0.55];
  for (let i = 0; i < 5; i++)
    b.cone(TAIL[i].p, TAIL[i + 1].p, TAIL[i].r, TAIL[i + 1].r, { bone: `tail${i}`, color: tailColors[i], k: 0.06, glow: tailGlow[i], soft: 0.035 });
  // fur lobes break up the tube silhouette
  for (let i = 1; i < 4; i++)
    for (const sx of [1, -1]) {
      const c = lerp3(TAIL[i].p, TAIL[i + 1].p, 0.5);
      const r = (TAIL[i].r + TAIL[i + 1].r) * 0.5;
      b.ellipsoid(add(c, [sx * r * 0.55, 0, -r * 0.2]), [r * 0.55, r * 0.75, r * 0.6], { bone: `tail${i}`, color: tailColors[i], k: 0.05, glow: tailGlow[i] });
    }
  // flame licks at the tip
  const tip = TAIL[4].p;
  for (const d of [[0.05, 0.15, 0.03], [-0.055, 0.13, 0.02], [0.0, 0.18, -0.045], [0.02, 0.1, 0.06]] as V3[])
    b.cone(add(tip, [0, 0.03, 0]), add(tip, d), 0.05, 0.006, { bone: 'tail4', color: C.flameTip, k: 0.045, glow: 0.8, soft: 0.04 });

  // ------------------------------------------------------------ back scales, placed on the actual surface
  const scaleZ = [0.29, 0.2, 0.11, 0.02, -0.07, -0.16, -0.25, -0.33];
  scaleZ.forEach((z, i) => {
    const y = b.surfaceY(0, z, 1.2, 0.3);
    const sz = 0.034 - i * 0.0022;
    const bone = z > 0.26 ? 'neck' : z > 0.1 ? 'chest' : z > -0.12 ? 'spine' : 'root';
    b.ellipsoid([0, y + sz * 0.15, z], [0.011, sz * 0.75, sz], { bone, color: C.scale, k: 0.008, rough: 0.42, rot: [-0.55, 0, 0], soft: 0.004 });
  });

  // ------------------------------------------------------------ carving
  for (const sx of [1, -1]) {
    const e = EMBERKIT_ANCHORS.eyeL.pos;
    b.sphere([sx * e[0], e[1], e[2]], 0.029, { bone: 'head', color: C.liner, op: 'sub', k: 0.012, soft: 0.006 });
    // inner ear hollow
    const n: V3 = [sx * 0.25, 0.1, 1];
    b.cone([sx * 0.074, 0.805, 0.462], [sx * 0.118, 0.948, 0.428], 0.032, 0.004, { bone: sx > 0 ? 'earL' : 'earR', color: C.earInner, op: 'sub', k: 0.008, flat: { n, f: 2.6 }, soft: 0.006 });
    // nostrils
    b.sphere([sx * 0.01, 0.699, 0.724], 0.0055, { bone: 'head', color: C.nose, op: 'sub', k: 0.003, rough: 0.3 });
  }
  // mouth line
  b.ellipsoid([0, 0.668, 0.625], [0.04, 0.0045, 0.05], { bone: 'jaw', color: C.mouth, op: 'sub', k: 0.006, soft: 0.004 });
  return b;
}

function paw(b: SculptBuilder, c: V3, sx: number, bone: string, toeZ: number) {
  const C = EMBERKIT_PALETTE;
  b.ellipsoid(c, [0.04, 0.03, 0.054], { bone, color: C.sock, k: 0.03 });
  for (const dx of [-0.022, 0, 0.022]) {
    const tx = c[0] + dx * sx;
    b.ellipsoid([tx, 0.024, toeZ], [0.0155, 0.016, 0.018], { bone, color: C.sock, k: 0.012 });
    b.cone([tx, 0.026, toeZ + 0.012], [tx, 0.006, toeZ + 0.03], 0.0065, 0.0018, { bone, color: C.claw, k: 0.003, rough: 0.35, soft: 0.003 });
  }
}

export const EMBERKIT_CELL = 0.011;

export const emberkitSpec: SculptSpec = {
  id: 'emberkit',
  plan: 'quad',
  cell: EMBERKIT_CELL,
  build: buildEmberkit,
  eyes: [EMBERKIT_ANCHORS.eyeL, EMBERKIT_ANCHORS.eyeR].map((e) => ({ bone: e.bone, pos: e.pos, yaw: e.yaw, pitch: e.pitch, radius: e.radius })),
  iris: AMBER_SLIT,
  lidColor: EMBERKIT_PALETTE.fur,
  accessories: [{ type: 'flame', bone: 'tail4', pos: EMBERKIT_ANCHORS.flame.pos }],
  material: { sheen: 0.6, sheenColor: '#ffb07a', glowColor: '#ff8a1e' },
  requiredBones: ['root', 'head', 'jaw', 'earL', 'earR', 'shL', 'hoR', 'tail4'],
};
