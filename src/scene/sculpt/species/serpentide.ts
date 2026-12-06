// Serpentide: sea serpent. The tail lies in a coil on the ground (bones tail0..), the neck rises out
// of it in an S (bones seg0..) to a horned dragon head with fin ears. Cream belly band, red dorsal fins.
import { add, ear, headCarve, headLayout, headParts, horn, lerp, sub, SIDES, type HeadParams } from '../kit';
import { SculptBuilder, type V3 } from '../sdf';
import type { SculptSpec } from '../types';

const BODY = '#2a5fa8';
const BELLY = '#ffe7a8';
const FIN = '#d64545';
const C = { body: BODY, dark: '#1c447e', belly: BELLY, nose: '#0f1e33', liner: '#0a1424', mouth: '#3a1020' };

// coil: angle sweeps 1.85 turns... of a circle shrinking inward; radius tapers to the tip
const COIL_N = 18;
const coil: { p: V3; r: number }[] = [];
for (let i = 0; i <= COIL_N; i++) {
  const t = i / COIL_N;
  const th = t * 1.85 * Math.PI;
  const R = 0.27 - 0.11 * t;
  const r = 0.1 - 0.075 * t;
  coil.push({ p: [R * Math.sin(th), r * 0.92, -0.06 + R * Math.cos(th)], r });
}
const NECK: V3[] = [coil[0].p, [0, 0.26, 0.25], [0, 0.45, 0.21], [0, 0.62, 0.13], [0, 0.76, 0.13]];
const NECK_R = [0.1, 0.095, 0.086, 0.078, 0.07];
const NECK_TOP = NECK[NECK.length - 1];

const H: HeadParams = { cranium: [0.1, 0.085, 0.115], muzzleLen: 0.15, muzzle: [0.064, 0.044], muzzleDrop: 0.01, brow: 1, eyeR: 0.024, eye: [0.06, 0.03, 0.07], eyeYaw: 0.5, crown: true, teeth: '#f4ecd8', fangs: true };
const HL = headLayout(add(NECK_TOP, [0, 0.03, 0.05]), H);
const earBase = (sx: number) => add(HL.headC, [sx * H.cranium[0] * 0.7, H.cranium[1] * 0.3, -H.cranium[2] * 0.2]);
const hornBase = (sx: number) => add(HL.headC, [sx * H.cranium[0] * 0.4, H.cranium[1] * 0.78, -H.cranium[2] * 0.25]);

// tail bones along the coil
const TAIL_AT = [5, 9, 13];
const coilBone = (i: number) => (i < TAIL_AT[0] ? 'root' : `tail${TAIL_AT.filter((a) => i >= a).length - 1}`);

function build(cell: number): SculptBuilder {
  const b = new SculptBuilder(cell * 3);
  b.surf = 'scale';
  b.bone('root', null, [0, 0.09, 0]);
  for (let i = 0; i < NECK.length - 1; i++) b.bone(`seg${i}`, i === 0 ? 'root' : `seg${i - 1}`, NECK[i]);
  b.bone('head', `seg${NECK.length - 2}`, NECK_TOP).bone('jaw', 'head', add(HL.jawA, [0, 0.006, -0.005]));
  b.bone('earL', 'head', earBase(1)).bone('earR', 'head', earBase(-1));
  TAIL_AT.forEach((ci, k) => b.bone(`tail${k}`, k === 0 ? 'root' : `tail${k - 1}`, coil[ci].p));

  // coil body with a pale underside stripe and a fin row on top
  for (let i = 0; i < COIL_N; i++) {
    const a = coil[i], c = coil[i + 1];
    const bone = coilBone(i);
    b.cone(a.p, c.p, a.r, c.r, { bone, color: BODY, k: 0.04, rough: 0.45 });
    b.cone(add(a.p, [0, -a.r * 0.45, 0]), add(c.p, [0, -c.r * 0.45, 0]), a.r * 0.7, c.r * 0.7, { bone, color: BELLY, k: 0.03, soft: 0.02, rough: 0.5 });
    if (i % 3 === 1 && i < COIL_N - 2) {
      const top = (q: { p: V3; r: number }) => add(q.p, [0, q.r * 0.85, 0]);
      const m = lerp(top(a), top(c), 0.3);
      b.tri(top(a), top(c), add(m, [0, a.r * 0.9, 0]), 0.011, { bone, color: FIN, k: 0.015, rough: 0.45 });
    }
  }
  // tail fluke at the coil tip
  const tip = coil[COIL_N], pre = coil[COIL_N - 2];
  const dir = sub(tip.p, pre.p);
  const fb = `tail${TAIL_AT.length - 1}`;
  b.tri(pre.p, add(tip.p, [dir[0] * 1.6, 0.11, dir[2] * 1.6]), add(tip.p, [dir[0] * 2.2, 0.02, dir[2] * 2.2]), 0.012, { bone: fb, color: FIN, k: 0.02, rough: 0.45 });

  // neck: S-curve, cream front band, fins down the back
  for (let i = 0; i < NECK.length - 1; i++) {
    const bone = `seg${i}`;
    b.cone(NECK[i], NECK[i + 1], NECK_R[i], NECK_R[i + 1], { bone, color: BODY, k: 0.05, rough: 0.45 });
    b.cone(add(NECK[i], [0, 0, NECK_R[i] * 0.5]), add(NECK[i + 1], [0, 0, NECK_R[i + 1] * 0.5]), NECK_R[i] * 0.66, NECK_R[i + 1] * 0.66, { bone, color: BELLY, k: 0.03, soft: 0.02, rough: 0.5 });
    if (i > 0) {
      const a = add(NECK[i], [0, 0, -NECK_R[i] * 0.85]), c = add(NECK[i + 1], [0, 0, -NECK_R[i + 1] * 0.85]);
      b.tri(a, c, add(lerp(a, c, 0.4), [0, 0.02, -0.08]), 0.011, { bone, color: FIN, k: 0.015, rough: 0.45 });
    }
  }

  headParts(b, HL, H, C);
  for (const [s, sx] of SIDES) {
    ear(b, 'fin', earBase(sx), sx, 1.4, `ear${s}`, { outer: FIN, inner: '#a82a2a' });
    horn(b, hornBase(sx), [sx * 0.15, 0.55, -0.7], [sx * 0.1, 0.1, -1], 0.17, 0.022, 'head', '#e8dcc0', '#fff6e0');
  }
  // crest fin down the back of the head
  b.tri(add(HL.headC, [0, H.cranium[1] * 0.85, -0.02]), add(HL.headC, [0, H.cranium[1] * 0.5, -H.cranium[2] * 1.1]), add(HL.headC, [0, H.cranium[1] * 1.5, -H.cranium[2] * 0.9]), 0.011, { bone: 'head', color: FIN, k: 0.015, rough: 0.45 });
  headCarve(b, HL, H, C);
  return b;
}

export const serpentideSpec: SculptSpec = {
  id: 'serpentide',
  plan: 'serpent',
  cell: 0.012,
  build,
  eyes: HL.eyes,
  iris: { inner: '#fff2c0', mid: '#ffb02a', outer: '#5a2a0a', pupil: 'slit' },
  lidColor: BODY,
  accessories: [],
  material: { sheen: 0.1, sheenColor: '#bfe6ff', glowColor: '#6fd0ff', clearcoat: 0.5 },
  requiredBones: ['root', 'seg0', 'seg3', 'head', 'jaw', 'earL', 'tail0', 'tail2'],
};
