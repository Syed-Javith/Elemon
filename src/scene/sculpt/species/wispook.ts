// Wispook: hovering ghost. Teardrop head-body, a skirt of swaying tendrils (ten{k}_{i}), arm nubs,
// a carved grin and big glowing eyes. Rendered with the translucent fresnel ghost material and an aura.
import { add, mx, SIDES } from '../kit';
import { SculptBuilder, type V3 } from '../sdf';
import type { EyeSpec, SculptSpec } from '../types';

const BODY = '#7a5cc9';
const PALE = '#b9a3ff';
const DARK = '#3b2a6b';

const HEAD_C: V3 = [0, 0.66, 0];
const HEAD_R: V3 = [0.2, 0.19, 0.18];
const TENDRILS = 5;

/** Point on the head ellipsoid's front surface at (x, y) offsets from its centre. */
function face(x: number, y: number, inset = 0): V3 {
  const q = 1 - (x / HEAD_R[0]) ** 2 - (y / HEAD_R[1]) ** 2;
  return [x, HEAD_C[1] + y, HEAD_C[2] + Math.sqrt(Math.max(0, q)) * HEAD_R[2] - inset];
}

const EYES: EyeSpec[] = SIDES.map(([, sx]) => ({ bone: 'head', pos: face(sx * 0.074, 0.025, 0.028), yaw: sx * 0.32, pitch: 0, radius: 0.044 }));

function tendrilPts(k: number): V3[] {
  const a = (k / TENDRILS) * Math.PI * 2 + 0.3;
  const c = Math.cos(a), s = Math.sin(a);
  const base: V3 = [c * 0.11, 0.33, s * 0.1 - 0.01];
  return [base, add(base, [c * 0.045, -0.09, s * 0.035]), add(base, [c * 0.06, -0.18, s * 0.04 - 0.03]), add(base, [c * 0.04 + s * 0.03, -0.26, s * 0.02 - 0.06])];
}

function build(cell: number): SculptBuilder {
  const b = new SculptBuilder(cell * 3);
  b.surf = 'ghost';
  b.bone('root', null, [0, 0.45, 0]).bone('chest', 'root', [0, 0.52, 0]).bone('head', 'chest', [0, 0.64, 0]);
  for (const [s, sx] of SIDES) b.bone(`arm${s}`, 'chest', [sx * 0.15, 0.5, 0.02]);
  for (let k = 0; k < TENDRILS; k++) {
    const P = tendrilPts(k);
    b.bone(`ten${k}_0`, 'root', P[0]).bone(`ten${k}_1`, `ten${k}_0`, P[1]).bone(`ten${k}_2`, `ten${k}_1`, P[2]);
  }

  b.ellipsoid(HEAD_C, HEAD_R, { bone: 'head', color: BODY, k: 0, rough: 0.5 });
  b.cone([0, 0.56, 0], [0, 0.35, -0.01], 0.17, 0.15, { bone: 'chest', color: BODY, k: 0.1, rough: 0.5 });
  b.ellipsoid([0, 0.34, -0.01], [0.165, 0.06, 0.155], { bone: 'root', color: PALE, k: 0.06, rough: 0.5, soft: 0.04 });
  // wispy curl on top of the head
  b.cone(add(HEAD_C, [0, 0.16, -0.02]), add(HEAD_C, [0, 0.25, -0.08]), 0.055, 0.03, { bone: 'head', color: BODY, k: 0.04, rough: 0.5 });
  b.cone(add(HEAD_C, [0, 0.25, -0.08]), add(HEAD_C, [0.01, 0.24, -0.16]), 0.03, 0.008, { bone: 'head', color: PALE, k: 0.02, rough: 0.5 });
  // flame-like wisps swept back around the curl
  for (const sx of [1, -1]) {
    const w0 = add(HEAD_C, [sx * 0.09, 0.14, -0.04]), w1 = add(w0, [sx * 0.055, 0.075, -0.05]), w2 = add(w1, [sx * 0.005, 0.07, -0.06]);
    b.cone(w0, w1, 0.05, 0.026, { bone: 'head', color: BODY, k: 0.03, rough: 0.5 });
    b.cone(w1, w2, 0.026, 0.005, { bone: 'head', color: PALE, k: 0.015, rough: 0.5, soft: 0.02 });
    // cheek wisps
    const c0 = add(HEAD_C, [sx * 0.17, -0.06, 0.0]);
    b.cone(c0, add(c0, [sx * 0.085, -0.015, -0.06]), 0.042, 0.005, { bone: 'head', color: PALE, k: 0.025, rough: 0.5, soft: 0.02 });
  }
  // ragged collar between head and body
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a);
    b.cone([c * 0.13, 0.53, q * 0.125], [c * 0.205, 0.455, q * 0.195], 0.045, 0.006, { bone: 'chest', color: i % 2 ? DARK : '#5a3fa0', k: 0.014, soft: 0.01, rough: 0.5 });
  }
  // three wispy fingers on each hand
  for (const [s, sx] of SIDES) for (const [dx, dy, dz] of [[0.06, 0.0, 0.02], [0.05, -0.04, 0.035], [0.02, -0.055, 0.03]]) {
    const h: V3 = [sx * 0.245, 0.432, 0.068];
    b.cone(h, add(h, [sx * dx, dy, dz]), 0.022, 0.005, { bone: `arm${s}`, color: PALE, k: 0.01, soft: 0.01, rough: 0.5 });
  }
  // arm nubs
  for (const [s, sx] of SIDES) b.cone(mx([0.14, 0.5, 0.02], sx), mx([0.25, 0.43, 0.07], sx), 0.055, 0.028, { bone: `arm${s}`, color: BODY, k: 0.05, rough: 0.5 });
  // tendrils fade to pale tips
  for (let k = 0; k < TENDRILS; k++) {
    const P = tendrilPts(k);
    const R = [0.06, 0.046, 0.032, 0.014];
    for (let i = 0; i < 3; i++) b.cone(P[i], P[i + 1], R[i], R[i + 1], { bone: `ten${k}_${i}`, color: i === 0 ? BODY : PALE, k: 0.04, rough: 0.5, soft: 0.04 });
  }
  // darker brow shading
  b.ellipsoid(face(0, 0.085, 0.03), [0.13, 0.03, 0.04], { bone: 'head', color: DARK, k: 0.03, soft: 0.04, rough: 0.5 });

  // carve: eye sockets and a wide grin (an arc of small spheres)
  for (const e of EYES) b.sphere(e.pos, e.radius * 1.07, { bone: 'head', color: DARK, op: 'sub', k: 0.012, soft: 0.006 });
  const N = 9;
  for (let i = 0; i < N; i++) {
    const x = -0.085 + (0.17 * i) / (N - 1);
    const y = -0.075 + 3.2 * x * x;
    b.sphere(face(x, y, 0.004), 0.021 - Math.abs(x) * 0.07, { bone: 'head', color: DARK, op: 'sub', k: 0.008, soft: 0.006 });
  }
  // a single fang at the corner of the grin
  const f = face(0.035, -0.073, 0.012);
  b.cone(f, add(f, [0, -0.028, 0.004]), 0.012, 0.002, { bone: 'head', color: '#f4f0ff', k: 0.004, rough: 0.3, surf: 'shell' });
  return b;
}

export const wispookSpec: SculptSpec = {
  id: 'wispook',
  plan: 'ghost',
  cell: 0.01,
  build,
  eyes: EYES,
  iris: { inner: '#fffbe0', mid: '#ffe14d', outer: '#c08a10', pupil: 'glow' },
  lidColor: BODY,
  accessories: [{ type: 'aura', bone: 'chest', pos: [0, 0.55, 0], radius: 0.4, color: '#9d7bff' }],
  material: { sheen: 0.2, sheenColor: '#d8c8ff', glowColor: '#ffe14d', ghost: { color: PALE, opacity: 0.8 } },
  requiredBones: ['root', 'chest', 'head', 'armL', 'armR', 'ten0_0', 'ten4_2'],
};
