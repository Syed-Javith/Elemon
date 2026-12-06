// Wyrmlord: champion wyvern. Upright biped on two strong legs, huge membrane wings, gold horns,
// six gold back spikes and a long thin tail ending in a spade.
import { add, chain, dorsal, headCarve, headLayout, headParts, horn, membraneWing, mx, SIDES, wingLayout, type HeadParams } from '../kit';
import { SculptBuilder, type V3 } from '../sdf';
import type { SculptSpec } from '../types';

const BODY = '#5b46c9';
const BELLY = '#e6d6ff';
const GOLD = '#ffd23d';
const C = { body: BODY, dark: '#3f2f94', belly: BELLY, nose: '#1a1230', liner: '#0e0a1e', mouth: '#3a1030' };

const NECK_BASE: V3 = [0, 0.93, 0.12];
const NECK_TOP: V3 = [0, 1.12, 0.2];
const H: HeadParams = { cranium: [0.1, 0.085, 0.115], muzzleLen: 0.17, muzzle: [0.06, 0.04], muzzleDrop: 0.02, brow: 1, eyeR: 0.022, eye: [0.058, 0.028, 0.07], eyeYaw: 0.5, crown: true, teeth: '#f4ecd8', fangs: true };
const HL = headLayout(add(NECK_TOP, [0, 0.03, 0.05]), H);
const SHOULDER = (sx: number): V3 => [sx * 0.12, 0.92, 0.02];
const SPAN = 0.95;
const TAIL: V3[] = [[0, 0.52, -0.24], [0, 0.4, -0.42], [0, 0.25, -0.6], [0, 0.13, -0.78], [0, 0.075, -0.95], [0, 0.07, -1.08]];
const TAIL_R = [0.11, 0.08, 0.06, 0.045, 0.032, 0.022];
const LEG = { hip: [0.14, 0.55, -0.08] as V3, kn: [0.16, 0.3, 0.06] as V3, ho: [0.155, 0.13, -0.06] as V3, foot: [0.155, 0.035, 0.04] as V3 };

function build(cell: number): SculptBuilder {
  const b = new SculptBuilder(cell * 3);
  b.surf = 'scale';
  b.bone('root', null, [0, 0.55, -0.1])
    .bone('spine', 'root', [0, 0.68, 0])
    .bone('chest', 'spine', [0, 0.8, 0.07])
    .bone('neck', 'chest', NECK_BASE)
    .bone('head', 'neck', NECK_TOP)
    .bone('jaw', 'head', add(HL.jawA, [0, 0.006, -0.005]));
  for (const [s, sx] of SIDES) {
    b.bone(`wing${s}`, 'chest', SHOULDER(sx)).bone(`wing${s}2`, `wing${s}`, wingLayout(SHOULDER(sx), sx, SPAN).wrist);
    b.bone(`hip${s}`, 'root', mx(LEG.hip, sx)).bone(`kn${s}`, `hip${s}`, mx(LEG.kn, sx)).bone(`ho${s}`, `kn${s}`, mx(LEG.ho, sx));
  }
  b.bone('tail0', 'root', TAIL[0]);
  for (let i = 1; i < TAIL.length - 1; i++) b.bone(`tail${i}`, `tail${i - 1}`, TAIL[i]);

  const o = { rough: 0.45 };
  // torso leaning upright, pale belly plates
  b.ellipsoid([0, 0.55, -0.1], [0.16, 0.17, 0.18], { bone: 'root', color: BODY, k: 0, ...o });
  b.ellipsoid([0, 0.68, 0.0], [0.15, 0.17, 0.15], { bone: 'spine', color: BODY, k: 0.09, ...o });
  b.ellipsoid([0, 0.8, 0.07], [0.17, 0.18, 0.16], { bone: 'chest', color: BODY, k: 0.09, ...o });
  for (let i = 0; i < 5; i++) {
    const y = 0.88 - i * 0.075;
    b.ellipsoid([0, y, 0.19 - Math.abs(i - 1.5) * 0.02], [0.1 - i * 0.006, 0.03, 0.05], { bone: i < 2 ? 'chest' : 'spine', color: BELLY, k: 0.035, soft: 0.012, surf: 'shell', rough: 0.4 });
  }
  b.cone(NECK_BASE, NECK_TOP, 0.105, 0.075, { bone: 'neck', color: BODY, k: 0.08, ...o });
  b.cone(add(NECK_BASE, [0, 0, 0.05]), add(NECK_TOP, [0, -0.01, 0.04]), 0.06, 0.045, { bone: 'neck', color: BELLY, k: 0.04, soft: 0.015, ...o });

  // legs: heavy thighs, digitigrade shins, three-toed feet
  for (const [s, sx] of SIDES) {
    b.ellipsoid(mx([0.14, 0.5, -0.06], sx), [0.085, 0.14, 0.12], { bone: `hip${s}`, color: BODY, k: 0.07, ...o });
    b.cone(mx(LEG.hip, sx), mx(LEG.kn, sx), 0.085, 0.055, { bone: `hip${s}`, color: BODY, k: 0.05, ...o });
    b.cone(mx(LEG.kn, sx), mx(LEG.ho, sx), 0.052, 0.04, { bone: `kn${s}`, color: BODY, k: 0.03, ...o });
    b.cone(mx(LEG.ho, sx), mx(LEG.foot, sx), 0.04, 0.034, { bone: `ho${s}`, color: C.dark, k: 0.025, ...o });
    const f = mx(LEG.foot, sx);
    for (const [dx, dz] of [[-0.035, 0.07], [0, 0.085], [0.035, 0.07]] as const) {
      const toe = add(f, [dx * sx, -0.01, dz]);
      b.cone(f, toe, 0.026, 0.018, { bone: `ho${s}`, color: C.dark, k: 0.015, ...o });
      b.cone(add(toe, [0, 0.005, 0]), add(toe, [0, -0.018, 0.035]), 0.012, 0.002, { bone: `ho${s}`, color: '#2a2220', k: 0.004, rough: 0.35, surf: 'shell' });
    }
  }
  // tail with a spade tip
  chain(b, TAIL, TAIL_R, (i) => `tail${Math.min(i, TAIL.length - 2)}`, () => BODY, () => ({ ...o, k: 0.05 }));
  const end = TAIL[TAIL.length - 1];
  const tb = `tail${TAIL.length - 2}`;
  for (const sx of [1, -1]) b.tri(add(end, [0, 0, 0.02]), add(end, [sx * 0.08, 0, -0.05]), add(end, [0, 0, -0.15]), 0.012, { bone: tb, color: GOLD, k: 0.015, surf: 'shell', rough: 0.35 });

  // wings
  for (const [s, sx] of SIDES) membraneWing(b, s, SHOULDER(sx), [sx * 0.07, 0.62, -0.16], SPAN, { bone: '#4a37a8', membrane: '#3d2c8f', claw: '#2a2220' });

  // head, gold horns and spikes
  headParts(b, HL, H, C);
  for (const sx of [1, -1]) {
    const hb = add(HL.headC, [sx * H.cranium[0] * 0.42, H.cranium[1] * 0.75, -H.cranium[2] * 0.25]);
    horn(b, hb, [sx * 0.15, 0.45, -0.8], [sx * 0.1, -0.1, -1], 0.26, 0.027, 'head', '#c8a030', GOLD);
    b.cone(add(HL.headC, [sx * 0.085, -0.03, -0.03]), add(HL.headC, [sx * 0.15, -0.0, -0.11]), 0.022, 0.004, { bone: 'head', color: GOLD, k: 0.015, surf: 'shell', flat: { n: [0, 1, 0], f: 2 } });
  }
  dorsal(b, 0.04, -0.32, 6, (z) => (z > 0.0 ? 'chest' : z > -0.15 ? 'spine' : 'root'), { color: GOLD, size: 0.055, shape: 'spike', surf: 'shell', taper: 0.35 });
  headCarve(b, HL, H, C);
  return b;
}

export const wyrmlordSpec: SculptSpec = {
  id: 'wyrmlord',
  plan: 'biped',
  cell: 0.0135,
  build,
  eyes: HL.eyes,
  iris: { inner: '#fff6c0', mid: '#ffd23d', outer: '#6a3a0a', pupil: 'slit' },
  lidColor: BODY,
  accessories: [],
  material: { sheen: 0.12, sheenColor: '#c8b8ff', glowColor: '#ffd23d', clearcoat: 0.3 },
  requiredBones: ['root', 'spine', 'chest', 'neck', 'head', 'jaw', 'wingL', 'wingR2', 'hipL', 'knR', 'hoL', 'tail4'],
};
