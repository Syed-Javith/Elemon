// Featherpip: plump hovering songbird. Bird body plan: egg body, beak with a hinged lower half,
// crest, feathered wings that flap (wingL/wingL2), a fanned tail and thin legs with talons.
import { add, lerp, mx, shade, SIDES } from '../kit';
import { SculptBuilder, type V3 } from '../sdf';
import type { EyeSpec, SculptSpec } from '../types';

const BODY = '#b8743a';
const BELLY = '#fff3dc';
const BREAST = '#f0a048';
const ACCENT = '#f2c53a';
const DARK = '#6e3e20';
const BAR = '#fff4e2';
const TIP = '#3e2414';
const LEG = '#e8a83a';

const HEAD_C: V3 = [0, 0.64, 0.08];
const EYES: EyeSpec[] = SIDES.map(([, sx]) => ({ bone: 'head', pos: add(HEAD_C, [sx * 0.074, 0.018, 0.078]), yaw: sx * 0.55, pitch: -0.05, radius: 0.03 }));
const SHOULDER = (sx: number): V3 => [sx * 0.15, 0.5, 0.0];
const WRIST = (sx: number): V3 => [sx * 0.3, 0.5, -0.04];

function build(cell: number): SculptBuilder {
  const b = new SculptBuilder(cell * 3);
  b.surf = 'fur';
  b.bone('root', null, [0, 0.38, 0])
    .bone('chest', 'root', [0, 0.46, 0.03])
    .bone('head', 'chest', [0, 0.58, 0.07])
    .bone('jaw', 'head', add(HEAD_C, [0, -0.035, 0.09]))
    .bone('tail0', 'root', [0, 0.36, -0.16])
    .bone('tail1', 'tail0', [0, 0.38, -0.24]);
  for (const [s, sx] of SIDES) {
    b.bone(`wing${s}`, 'chest', SHOULDER(sx)).bone(`wing${s}2`, `wing${s}`, WRIST(sx));
    b.bone(`hip${s}`, 'root', [sx * 0.06, 0.27, 0.01]).bone(`kn${s}`, `hip${s}`, [sx * 0.065, 0.14, 0.03]);
  }

  // body: egg + chest + head, belly bib
  b.ellipsoid([0, 0.4, 0], [0.17, 0.18, 0.19], { bone: 'root', color: BODY, k: 0 });
  b.ellipsoid([0, 0.5, 0.04], [0.145, 0.14, 0.14], { bone: 'chest', color: BODY, k: 0.08 });
  b.ellipsoid(HEAD_C, [0.12, 0.115, 0.115], { bone: 'head', color: BODY, k: 0.07 });
  b.ellipsoid([0, 0.42, 0.1], [0.125, 0.14, 0.11], { bone: 'root', color: BELLY, k: 0.06, soft: 0.025 });
  b.ellipsoid(add(HEAD_C, [0, -0.06, 0.06]), [0.085, 0.06, 0.07], { bone: 'head', color: BELLY, k: 0.04, soft: 0.02 });
  // darker back and cap
  b.ellipsoid([0, 0.5, -0.06], [0.12, 0.09, 0.14], { bone: 'chest', color: DARK, k: 0.06, soft: 0.03 });
  b.ellipsoid(add(HEAD_C, [0, 0.06, -0.01]), [0.08, 0.06, 0.08], { bone: 'head', color: DARK, k: 0.04, soft: 0.025 });
  // chest fluff
  for (const sx of [1, 0, -1]) b.ellipsoid([sx * 0.06, 0.5, 0.15], [0.05, 0.045, 0.03], { bone: 'chest', color: BELLY, k: 0.04, soft: 0.02 });

  // beak: upper on head, lower on jaw
  const bA = add(HEAD_C, [0, -0.012, 0.1]);
  b.cone(bA, add(HEAD_C, [0, -0.035, 0.19]), 0.04, 0.005, { bone: 'head', color: ACCENT, k: 0.015, rough: 0.35, surf: 'shell', flat: { n: [1, 0, 0], f: 0.8 } });
  b.cone(add(HEAD_C, [0, -0.045, 0.1]), add(HEAD_C, [0, -0.052, 0.16]), 0.03, 0.005, { bone: 'jaw', color: shade(ACCENT, 0.85), k: 0.012, rough: 0.35, surf: 'shell' });
  // crest
  for (const [dx, len, a] of [[0, 0.13, 0.15], [0.025, 0.1, 0.35], [-0.025, 0.1, 0.35]] as const)
    b.cone(add(HEAD_C, [dx, 0.09, 0.03]), add(HEAD_C, [dx * 2.5, 0.09 + len * Math.cos(a), 0.03 - len * Math.sin(a) - 0.04]), 0.026, 0.005, { bone: 'head', color: ACCENT, k: 0.015, flat: { n: [1, 0, 0], f: 2.2 } });
  // cheek dots (pale, not red)
  for (const sx of [1, -1]) b.ellipsoid(add(HEAD_C, [sx * 0.09, -0.04, 0.05]), [0.025, 0.02, 0.02], { bone: 'head', color: '#f6e2b8', k: 0.02, soft: 0.012 });

  // wings: covert pad, pale wing bar, a row of broad secondaries and fanned primaries with dark tips
  for (const [s, sx] of SIDES) {
    const w1 = `wing${s}`, w2 = `wing${s}2`;
    b.ellipsoid(mx([0.2, 0.505, -0.01], sx), [0.1, 0.034, 0.095], { bone: w1, color: BODY, k: 0.045 });
    b.ellipsoid(mx([0.22, 0.512, -0.05], sx), [0.08, 0.02, 0.03], { bone: w1, color: BAR, k: 0.02, soft: 0.01 });
    for (let i = 0; i < 4; i++) {
      const base = mx([0.17 + i * 0.04, 0.5, -0.04], sx);
      const tip = mx([0.19 + i * 0.04, 0.46 - i * 0.012, -0.17 - i * 0.01], sx);
      b.cone(base, tip, 0.034, 0.022, { bone: i < 2 ? w1 : w2, color: i % 2 ? DARK : shade(DARK, 1.12), k: 0.014, flat: { n: [0, 1, 0], f: 2.6 } });
    }
    b.ellipsoid(mx([0.31, 0.48, -0.04], sx), [0.08, 0.028, 0.08], { bone: w2, color: DARK, k: 0.03, rot: [0, 0, sx * -0.45] });
    for (let i = 0; i < 6; i++) {
      const base = mx([0.29 + i * 0.012, 0.495, -0.02 - i * 0.012], sx);
      const tip = mx([0.5 - i * 0.03, 0.4 + i * 0.006, -0.05 - i * 0.042], sx);
      b.cone(base, tip, 0.044, 0.016, { bone: w2, color: i % 2 ? DARK : shade(DARK, 0.86), k: 0.012, flat: { n: [sx * 0.45, 0.89, 0], f: 2.6 } });
      b.sphere(lerp(base, tip, 0.93), 0.013, { bone: w2, color: TIP, k: 0.008, soft: 0.01 });
    }
  }
  // tail fan with pale tips
  for (let i = 0; i < 7; i++) {
    const a = -0.72 + i * 0.24;
    const tip: V3 = [Math.sin(a) * 0.14, 0.45, -0.17 - 0.19 * Math.cos(a)];
    b.cone([0, 0.37, -0.15], tip, 0.03, 0.017, { bone: 'tail1', color: i === 3 ? DARK : shade(DARK, 0.9 + (i % 2) * 0.15), k: 0.014, flat: { n: [0, 0.94, 0.33], f: 2.4 } });
    b.sphere(lerp([0, 0.37, -0.15], tip, 0.94), 0.014, { bone: 'tail1', color: BAR, k: 0.008, soft: 0.01 });
  }
  b.ellipsoid([0, 0.37, -0.15], [0.06, 0.04, 0.05], { bone: 'tail0', color: BODY, k: 0.04 });
  // orange breast with a scalloped lower edge
  b.paint([0, 0.5, 0.15], [0.17, 0.075, 0.14], BREAST, { soft: 0.018, rough: 0.8 });
  for (let i = 0; i < 5; i++) b.paint([(i - 2) * 0.05, 0.43 - Math.abs(i - 2) * -0.012, 0.17], [0.021, 0.034, 0.08], BREAST, { soft: 0.006 });
  // small dark flecks on the belly
  for (const [x, y] of [[-0.06, 0.36], [0, 0.375], [0.06, 0.36], [-0.03, 0.32], [0.03, 0.32]]) b.paint([x, y, 0.17], [0.009, 0.014, 0.07], '#b07a48', { soft: 0.004 });
  // dark eye stripe, pale brow, warm cheek and chestnut cap
  b.paint(add(HEAD_C, [0, 0.12, -0.01]), [0.09, 0.06, 0.11], DARK, { soft: 0.015 });
  for (const sx of [1, -1]) {
    b.paint(add(HEAD_C, [sx * 0.095, 0.018, 0.02]), [0.05, 0.02, 0.085], TIP, { soft: 0.007, rot: [-0.1, sx * 0.3, 0] });
    b.paint(add(HEAD_C, [sx * 0.09, 0.058, 0.04]), [0.05, 0.01, 0.07], BAR, { soft: 0.006, rot: [-0.1, sx * 0.3, 0] });
    b.paint(add(HEAD_C, [sx * 0.09, -0.04, 0.06]), [0.04, 0.02, 0.03], BREAST, { soft: 0.012 });
    // pale bar and dark trailing half across each wing
    b.paint([sx * 0.25, 0.5, -0.075], [0.11, 0.08, 0.014], BAR, { soft: 0.005 });
  }

  // thin legs with talons
  for (const [s, sx] of SIDES) {
    b.ellipsoid([sx * 0.065, 0.28, 0.02], [0.055, 0.085, 0.06], { bone: `hip${s}`, color: BODY, k: 0.04 });
    b.cone([sx * 0.065, 0.27, 0.02], [sx * 0.065, 0.14, 0.03], 0.024, 0.02, { bone: `hip${s}`, color: LEG, k: 0.02, rough: 0.45, surf: 'scale' });
    b.cone([sx * 0.065, 0.14, 0.03], [sx * 0.065, 0.035, 0.03], 0.02, 0.018, { bone: `kn${s}`, color: LEG, k: 0.012, rough: 0.45, surf: 'scale' });
    const ankle: V3 = [sx * 0.065, 0.025, 0.03];
    for (const [dx, dz] of [[-0.025, 0.06], [0, 0.07], [0.025, 0.06], [0, -0.04]] as const)
      b.cone(ankle, add(ankle, [dx * sx, -0.01, dz]), 0.015, 0.006, { bone: `kn${s}`, color: LEG, k: 0.008, rough: 0.4, surf: 'shell' });
  }

  // carve: eye sockets, mouth gap between the beak halves
  for (const e of EYES) b.sphere(e.pos, e.radius * 1.07, { bone: 'head', color: '#2a1a0e', op: 'sub', k: 0.012, soft: 0.006 });
  b.ellipsoid(lerp(add(HEAD_C, [0, -0.04, 0.1]), add(HEAD_C, [0, -0.045, 0.17]), 0.5), [0.03, 0.004, 0.05], { bone: 'jaw', color: '#5a2a1a', op: 'sub', k: 0.004 });
  return b;
}

export const featherpipSpec: SculptSpec = {
  id: 'featherpip',
  plan: 'bird',
  cell: 0.0095,
  build,
  eyes: EYES,
  iris: { inner: '#6a4a2a', mid: '#2a1a0e', outer: '#0a0604', pupil: 'round' },
  lidColor: BODY,
  accessories: [],
  material: { sheen: 0.55, sheenColor: '#fff1d6', glowColor: '#ffe08a' },
  requiredBones: ['root', 'chest', 'head', 'jaw', 'wingL', 'wingR', 'wingL2', 'wingR2', 'tail0', 'hipL', 'knR'],
};
