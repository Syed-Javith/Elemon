// Pebblor: rock golem. Noise-displaced boulders for torso, head and fists, embedded pebbles,
// moss on the upper surfaces and deep-set glowing eyes. Golem plan: arms armL/foreL, short legs.
import { add, mx, SIDES } from '../kit';
import { SculptBuilder, type V3 } from '../sdf';
import type { EyeSpec, SculptSpec } from '../types';

const BODY = '#8f8476';
const LIGHT = '#b6aa96';
const DARK = '#5e554a';
const MOSS = '#6f8a4a';

const HEAD_C: V3 = [0, 0.79, 0.05];
const EYES: EyeSpec[] = SIDES.map(([, sx]) => ({ bone: 'head', pos: add(HEAD_C, [sx * 0.052, 0.0, 0.098]), yaw: sx * 0.2, pitch: 0, radius: 0.024 }));

const rock = (amp: number, freq: number) => ({ surf: 'rock' as const, rough: 0.9, noise: { amp, freq } });

/** Point on an ellipsoid surface in direction (unnormalised) d, pushed in by `inset`. */
function onEllipsoid(c: V3, r: V3, d: V3, inset: number): V3 {
  const n = Math.hypot(d[0] / r[0], d[1] / r[1], d[2] / r[2]);
  const l = Math.hypot(...d);
  return [0, 1, 2].map((i) => c[i] + d[i] / n - (d[i] / l) * inset) as V3;
}

function build(cell: number): SculptBuilder {
  const b = new SculptBuilder(cell * 3);
  b.surf = 'rock';
  b.bone('root', null, [0, 0.3, 0])
    .bone('spine', 'root', [0, 0.45, 0])
    .bone('chest', 'spine', [0, 0.58, 0])
    .bone('head', 'chest', [0, 0.7, 0.03])
    .bone('jaw', 'head', [0, 0.74, 0.07]);
  for (const [s, sx] of SIDES) {
    b.bone(`arm${s}`, 'chest', [sx * 0.27, 0.64, 0]).bone(`fore${s}`, `arm${s}`, [sx * 0.33, 0.42, 0.04]);
    b.bone(`hip${s}`, 'root', [sx * 0.12, 0.3, 0]).bone(`kn${s}`, `hip${s}`, [sx * 0.13, 0.16, 0.02]);
  }

  // torso boulders
  const torsoC: V3 = [0, 0.49, 0], torsoR: V3 = [0.23, 0.22, 0.19];
  b.ellipsoid(torsoC, torsoR, { bone: 'spine', color: BODY, k: 0, ...rock(0.02, 7) });
  b.ellipsoid([0, 0.62, 0.0], [0.26, 0.14, 0.18], { bone: 'chest', color: BODY, k: 0.07, ...rock(0.018, 8) });
  b.ellipsoid([0, 0.46, 0.13], [0.15, 0.15, 0.07], { bone: 'spine', color: LIGHT, k: 0.05, soft: 0.03, ...rock(0.008, 14) });
  // head sunk between the shoulders, heavy brow, jaw slab
  b.ellipsoid(HEAD_C, [0.125, 0.105, 0.115], { bone: 'head', color: BODY, k: 0.06, ...rock(0.012, 11) });
  b.ellipsoid(add(HEAD_C, [0, 0.045, 0.085]), [0.115, 0.03, 0.045], { bone: 'head', color: DARK, k: 0.03, ...rock(0.006, 18) });
  b.ellipsoid(add(HEAD_C, [0, -0.07, 0.06]), [0.09, 0.035, 0.065], { bone: 'jaw', color: BODY, k: 0.03, ...rock(0.006, 16) });
  // moss on top of the head and shoulders
  b.ellipsoid(add(HEAD_C, [0.02, 0.09, -0.01]), [0.08, 0.025, 0.07], { bone: 'head', color: MOSS, k: 0.03, soft: 0.02, surf: 'fur', rough: 0.95 });

  for (const [s, sx] of SIDES) {
    const arm = `arm${s}`, fore = `fore${s}`;
    b.sphere(mx([0.27, 0.65, 0], sx), 0.105, { bone: arm, color: BODY, k: 0.05, ...rock(0.015, 10) });
    b.ellipsoid(mx([0.28, 0.73, -0.01], sx), [0.07, 0.02, 0.06], { bone: arm, color: MOSS, k: 0.03, soft: 0.02, surf: 'fur', rough: 0.95 });
    b.cone(mx([0.29, 0.62, 0], sx), mx([0.33, 0.42, 0.04], sx), 0.075, 0.064, { bone: arm, color: DARK, k: 0.04, ...rock(0.01, 12) });
    b.cone(mx([0.33, 0.42, 0.04], sx), mx([0.33, 0.25, 0.08], sx), 0.068, 0.08, { bone: fore, color: BODY, k: 0.03, ...rock(0.012, 12) });
    b.ellipsoid(mx([0.33, 0.19, 0.09], sx), [0.1, 0.09, 0.1], { bone: fore, color: BODY, k: 0.04, ...rock(0.016, 9) });
    for (const dx of [-0.045, 0, 0.045]) b.sphere(mx([0.33 + dx, 0.2, 0.18], sx), 0.03, { bone: fore, color: LIGHT, k: 0.015, ...rock(0.004, 25) });
    // stubby legs
    b.cone(mx([0.12, 0.32, 0], sx), mx([0.13, 0.15, 0.02], sx), 0.095, 0.085, { bone: `hip${s}`, color: DARK, k: 0.05, ...rock(0.01, 11) });
    b.ellipsoid(mx([0.13, 0.055, 0.04], sx), [0.1, 0.06, 0.12], { bone: `kn${s}`, color: BODY, k: 0.04, ...rock(0.01, 12) });
  }
  // embedded pebbles around the torso
  const peb: [V3, number, string][] = [
    [[0.6, 0.2, 0.7], 0.032, LIGHT], [[-0.7, 0.4, 0.5], 0.028, DARK], [[0.85, -0.3, 0.3], 0.03, LIGHT],
    [[-0.8, -0.2, 0.4], 0.035, LIGHT], [[0.3, 0.7, -0.6], 0.03, DARK], [[-0.4, 0.1, -0.9], 0.034, LIGHT],
    [[0.5, -0.5, -0.6], 0.028, DARK], [[0.1, -0.6, 0.8], 0.026, DARK],
  ];
  for (const [d, r, c] of peb) b.sphere(onEllipsoid(torsoC, torsoR, d, 0.01), r, { bone: 'spine', color: c, k: 0.012, soft: 0.008, ...rock(0.004, 30) });

  // carve: deep eye sockets, a crack of a mouth
  for (const e of EYES) b.sphere(add(e.pos, [0, 0, 0.004]), e.radius * 1.3, { bone: 'head', color: '#1a1410', op: 'sub', k: 0.01, soft: 0.006 });
  b.ellipsoid(add(HEAD_C, [0, -0.045, 0.115]), [0.05, 0.006, 0.03], { bone: 'jaw', color: '#1a1410', op: 'sub', k: 0.005 });
  return b;
}

export const pebblorSpec: SculptSpec = {
  id: 'pebblor',
  plan: 'golem',
  cell: 0.011,
  build,
  eyes: EYES,
  iris: { inner: '#fff2b0', mid: '#ffb84a', outer: '#7a3a0a', pupil: 'glow' },
  lidColor: DARK,
  accessories: [],
  material: { sheen: 0, sheenColor: '#ffffff', glowColor: '#ffb84a' },
  requiredBones: ['root', 'spine', 'chest', 'head', 'armL', 'foreR', 'hipL', 'knR'],
};
