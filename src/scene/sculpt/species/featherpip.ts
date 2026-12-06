// Featherpip: plump hovering songbird. Bird body plan: egg body, beak with a hinged lower half,
// crest, feathered wings that flap (wingL/wingL2), a fanned tail and thin legs with talons.
import { add, lerp, mx, shade, SIDES } from '../kit';
import { SculptBuilder, type V3 } from '../sdf';
import type { EyeSpec, SculptSpec } from '../types';

const BODY = '#c99a62';
const BELLY = '#fff1d6';
const ACCENT = '#e8c33a';
const DARK = shade(BODY, 0.62);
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

  // wings: covert pad + primaries fanning back
  for (const [s, sx] of SIDES) {
    const w1 = `wing${s}`, w2 = `wing${s}2`;
    b.ellipsoid(mx([0.2, 0.5, -0.01], sx), [0.085, 0.03, 0.08], { bone: w1, color: BODY, k: 0.04 });
    b.ellipsoid(mx([0.3, 0.495, -0.04], sx), [0.075, 0.026, 0.075], { bone: w2, color: DARK, k: 0.03 });
    for (let i = 0; i < 5; i++) {
      const base = mx([0.27 + i * 0.012, 0.49, -0.03 - i * 0.01], sx);
      const tip = mx([0.5 - i * 0.035, 0.485 - i * 0.006, -0.07 - i * 0.05], sx);
      b.cone(base, tip, 0.036, 0.01, { bone: w2, color: i % 2 ? DARK : shade(DARK, 0.85), k: 0.012, flat: { n: [0, 1, 0], f: 2.4 } });
    }
  }
  // tail fan
  for (let i = 0; i < 5; i++) {
    const a = -0.6 + i * 0.3;
    const tip: V3 = [Math.sin(a) * 0.11, 0.44, -0.16 - 0.15 * Math.cos(a)];
    b.cone([0, 0.37, -0.15], tip, 0.03, 0.014, { bone: 'tail1', color: i === 2 ? DARK : shade(DARK, 0.9), k: 0.014, flat: { n: [0, 0.94, 0.33], f: 2.4 } });
  }
  b.ellipsoid([0, 0.37, -0.15], [0.06, 0.04, 0.05], { bone: 'tail0', color: BODY, k: 0.04 });
  // thin legs with talons
  for (const [s, sx] of SIDES) {
    b.ellipsoid([sx * 0.065, 0.28, 0.02], [0.05, 0.05, 0.05], { bone: `hip${s}`, color: BODY, k: 0.04 });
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
