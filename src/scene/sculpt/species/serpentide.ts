// Serpentide: sea serpent. The tail lies in a coil on the ground (bones tail0..), the neck rises out
// of it in an S (bones seg0..) to a horned dragon head with fin ears. Cream belly band, red dorsal fins.
import { add, ear, headCarve, headLayout, headParts, horn, lerp, scutes, sub, SIDES, type HeadParams } from '../kit';
import { SculptBuilder, type V3 } from '../sdf';
import type { SculptSpec } from '../types';

const BODY = '#2a5fa8';
const BELLY = '#ffe7a8';
const FIN = '#d64545';
const RAY = '#8f2233';
const TEAL = '#4cc4dc';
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
    const mid = lerp(a.p, c.p, 0.5);
    if (i % 2 === 0) b.paint(add(mid, [0, a.r * 0.95, 0]), [a.r * 0.85, a.r * 0.62, a.r * 0.32 + 0.012], C.dark, { soft: 0.01, rough: 0.45, rot: [0, Math.atan2(c.p[0] - a.p[0], c.p[2] - a.p[2]), 0] });
    if (i % 3 === 1 && i < COIL_N - 4) {
      const out = Math.hypot(mid[0], mid[2] + 0.06);
      b.sphere(add(mid, [(mid[0] / out) * a.r * 0.9, a.r * 0.2, ((mid[2] + 0.06) / out) * a.r * 0.9]), a.r * 0.2, { bone, color: TEAL, k: 0.008, soft: 0.005, glow: 0.25 });
    }
    if (i > 2 && i < COIL_N - 2) {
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

  // neck: smooth S-curve resampled from the bone points, with cream scutes, dark saddles and a rayed sail
  const at = (u: number): { p: V3; r: number; seg: number } => {
    const n = NECK.length - 1, i = Math.min(n - 1, Math.floor(u)), t = u - i;
    const q = [NECK[Math.max(0, i - 1)], NECK[i], NECK[i + 1], NECK[Math.min(n, i + 2)]];
    const p = [0, 1, 2].map((k) => 0.5 * (2 * q[1][k] + (q[2][k] - q[0][k]) * t + (2 * q[0][k] - 5 * q[1][k] + 4 * q[2][k] - q[3][k]) * t * t + (3 * q[1][k] - q[0][k] - 3 * q[2][k] + q[3][k]) * t * t * t)) as V3;
    return { p, r: NECK_R[i] + (NECK_R[i + 1] - NECK_R[i]) * t, seg: i };
  };
  const STEPS = 16, SPAN = NECK.length - 1;
  for (let i = 0; i < STEPS; i++) {
    const a = at((i / STEPS) * SPAN), c = at(((i + 1) / STEPS) * SPAN);
    const bone = `seg${a.seg}`;
    b.cone(a.p, c.p, a.r, c.r, { bone, color: BODY, k: 0.02, rough: 0.45 });
    const d = sub(c.p, a.p), l = Math.hypot(...d);
    const front: V3 = [0, -d[2] / l, d[1] / l]; // outward on the belly side
    const m = lerp(a.p, c.p, 0.5), r = (a.r + c.r) / 2;
    if (i > 1) scutes(b, [{ p: add(m, [0, front[1] * r * 0.82, front[2] * r * 0.82]), n: [front[1], front[2]], w: r * 0.74, h: 0.034, bone }], BELLY);
    if (i % 3 === 2) b.paint(add(m, [0, -front[1] * r * 0.8, -front[2] * r * 0.8]), [r * 1.1, 0.024, r * 0.75], C.dark, { soft: 0.008, rough: 0.45 });
    for (const sx of [1, -1]) if (i % 2 === 1 && i > 2) b.ellipsoid(add(m, [sx * r * 0.93, 0, 0]), [0.012, 0.018, 0.022], { bone, color: TEAL, k: 0.008, soft: 0.005, glow: 0.25 });
    if (i > 2) {
      const back = (q: { p: V3; r: number }, out: number): V3 => add(q.p, [0, -front[1] * (q.r * 0.85 + out), -front[2] * (q.r * 0.85 + out)]);
      const peak = back(c, 0.05 + 0.055 * Math.sin((i / STEPS) * Math.PI));
      b.tri(back(a, 0), back(c, 0), peak, 0.011, { bone, color: FIN, k: 0.01, rough: 0.45 });
      b.cone(back(a, 0), add(peak, [0, 0.012, -0.012]), 0.013, 0.004, { bone, color: RAY, k: 0.006, rough: 0.4 });
    }
  }

  headParts(b, HL, H, C);
  for (const [s, sx] of SIDES) {
    ear(b, 'fin', earBase(sx), sx, 1.4, `ear${s}`, { outer: FIN, inner: '#a82a2a' });
    horn(b, hornBase(sx), [sx * 0.15, 0.55, -0.7], [sx * 0.1, 0.1, -1], 0.17, 0.022, 'head', '#e8dcc0', '#fff6e0');
  }
  // rayed gill frills and trailing chin barbels
  for (const sx of [1, -1]) {
    const root = add(HL.headC, [sx * 0.078, -0.035, -0.05]);
    const tips: V3[] = [[0.1, 0.05, -0.08], [0.125, -0.02, -0.08], [0.095, -0.085, -0.06]].map(([x, y, z2]) => add(root, [sx * x, y, z2]));
    for (let i = 0; i < 2; i++) b.tri(root, tips[i], tips[i + 1], 0.011, { bone: 'head', color: FIN, k: 0.012, rough: 0.45 });
    for (const t of tips) b.cone(root, t, 0.014, 0.004, { bone: 'head', color: RAY, k: 0.006 });
    const w0 = add(HL.muzzleB, [sx * 0.035, -0.012, -0.01]), w1 = add(w0, [sx * 0.06, -0.05, -0.02]), w2 = add(w1, [sx * 0.035, -0.07, -0.05]);
    b.cone(w0, w1, 0.011, 0.009, { bone: 'head', color: TEAL, k: 0.012 });
    b.cone(w1, w2, 0.009, 0.004, { bone: 'head', color: TEAL, k: 0.006, glow: 0.3 });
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
