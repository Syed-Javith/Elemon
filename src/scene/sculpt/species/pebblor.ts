// Pebblor: rock golem. Noise-displaced boulders for torso, head and fists, embedded pebbles,
// moss on the upper surfaces and deep-set glowing eyes. Golem plan: arms armL/foreL, short legs.
import { add, mx, SIDES } from '../kit';
import { SculptBuilder, type V3 } from '../sdf';
import type { EyeSpec, SculptSpec } from '../types';

const BODY = '#8f8476';
const LIGHT = '#b6aa96';
const DARK = '#5e554a';
const MOSS = '#7fa83f';
const CRYSTAL = '#ffb23e';
const CRYSTAL_TIP = '#ffe9a0';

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

  // amber crystals growing from the shoulders and back
  const shard = (p: V3, d: V3, len: number, r: number, bone: string) => {
    const l = Math.hypot(...d), u: V3 = [d[0] / l, d[1] / l, d[2] / l];
    const m = add(p, [u[0] * len * 0.65, u[1] * len * 0.65, u[2] * len * 0.65]);
    b.cone(p, m, r, r * 0.86, { bone, color: CRYSTAL, k: 0.006, soft: 0.006, rough: 0.15, surf: 'shell', glow: 0.45 });
    b.cone(m, add(p, [u[0] * len, u[1] * len, u[2] * len]), r * 0.86, 0.003, { bone, color: CRYSTAL_TIP, k: 0.003, soft: 0.01, rough: 0.15, surf: 'shell', glow: 0.7 });
  };
  for (const [s, sx] of SIDES) {
    shard([sx * 0.3, 0.71, -0.03], [sx * 0.5, 1, -0.2], 0.17, 0.03, `arm${s}`);
    shard([sx * 0.33, 0.68, 0.01], [sx * 1, 0.8, 0.2], 0.12, 0.023, `arm${s}`);
    shard([sx * 0.27, 0.71, -0.06], [sx * 0.1, 1, -0.6], 0.12, 0.022, `arm${s}`);
    shard([sx * 0.07, 0.66, -0.13], [sx * 0.3, 0.7, -1], 0.16, 0.03, 'chest');
    // hanging moss on the forearms and knees
    b.ellipsoid(mx([0.365, 0.36, 0.05], sx), [0.045, 0.06, 0.05], { bone: `fore${s}`, color: MOSS, k: 0.015, soft: 0.012, surf: 'fur', rough: 0.95 });
    b.ellipsoid(mx([0.135, 0.19, 0.085], sx), [0.05, 0.03, 0.03], { bone: `hip${s}`, color: MOSS, k: 0.015, soft: 0.012, surf: 'fur', rough: 0.95 });
  }
  shard([0, 0.52, 0.165], [0, 0.15, 1], 0.075, 0.034, 'spine');
  // a seedling on its head
  const sp = add(HEAD_C, [0.02, 0.1, -0.01]);
  b.cone(sp, add(sp, [0.01, 0.09, 0]), 0.011, 0.007, { bone: 'head', color: '#5c8a34', k: 0.01, surf: 'leaf' });
  for (const sx of [1, -1]) b.ellipsoid(add(sp, [0.01 + sx * 0.04, 0.105, 0.005]), [0.042, 0.009, 0.024], { bone: 'head', color: '#8fd04a', k: 0.006, soft: 0.005, surf: 'leaf', rot: [0, 0, sx * 0.45] });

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
  material: { sheen: 0, sheenColor: '#ffffff', glowColor: '#ffa02a' },
  requiredBones: ['root', 'spine', 'chest', 'head', 'armL', 'foreR', 'hipL', 'knR'],
};
