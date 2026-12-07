// Terrain height and ground queries for a region layout. Pure and deterministic: the renderer, collision,
// scatter placement and tests all read the same functions.
import type { RegionLayout, V2 } from './types';

export const WATER_Y = -0.45;

const fract = (x: number) => x - Math.floor(x);
function hash2(x: number, z: number) {
  return fract(Math.sin(x * 127.1 + z * 311.7) * 43758.5453123);
}
function vnoise(x: number, z: number) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x: number, z: number, oct = 4) {
  let s = 0, amp = 0.5, f = 1;
  for (let i = 0; i < oct; i++) {
    s += vnoise(x * f, z * f) * amp;
    f *= 2.03;
    amp *= 0.5;
  }
  return s;
}

const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** Distance from p to segment ab and the parameter t along it. */
export function segDist(px: number, pz: number, a: V2, b: V2): [number, number] {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l2));
  const qx = a[0] + dx * t - px, qz = a[1] + dz * t - pz;
  return [Math.hypot(qx, qz), t];
}

export function polylineDist(px: number, pz: number, pts: V2[]): number {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) best = Math.min(best, segDist(px, pz, pts[i], pts[i + 1])[0]);
  return best;
}

export interface Ground {
  height: (x: number, z: number) => number;
  /** Signed distance to the nearest path edge (negative = on a path). */
  path: (x: number, z: number) => number;
  /** Distance to the river centre line. */
  river: (x: number, z: number) => number;
  water: (x: number, z: number) => boolean;
  onBridge: (x: number, z: number) => boolean;
  forest: (x: number, z: number) => number; // 0..1 density
  /** How strongly a point is inside a flattened clearing (0..1). */
  clearing: (x: number, z: number) => number;
}

/** Builds the ground queries for a layout (cheap; cache the result per layout). */
export function makeGround(L: RegionLayout): Ground {
  const path = (x: number, z: number) => {
    let best = Infinity;
    for (const p of L.paths) best = Math.min(best, polylineDist(x, z, p.points) - p.width / 2);
    return best;
  };
  const river = (x: number, z: number) => polylineDist(x, z, L.river.points);
  const pondDist = (x: number, z: number) => {
    let best = Infinity;
    for (const p of L.ponds) best = Math.min(best, Math.hypot(x - p.center[0], z - p.center[1]) - p.radius);
    return best;
  };
  const onBridge = (x: number, z: number) =>
    L.bridges.some((b) => {
      const dx = x - b.pos[0], dz = z - b.pos[1];
      const s = Math.sin(b.rot), c = Math.cos(b.rot);
      const along = dx * s + dz * c;
      const across = dx * c - dz * s;
      return Math.abs(along) < b.length / 2 && Math.abs(across) < 1.6;
    });
  const clearing = (x: number, z: number) => {
    let w = 0;
    for (const c of L.clearings) w = Math.max(w, 1 - smooth(c.radius * 0.75, c.radius, Math.hypot(x - c.center[0], z - c.center[1])));
    return w;
  };
  const forest = (x: number, z: number) => {
    let w = 0;
    for (const f of L.forest) w = Math.max(w, 1 - smooth(f.radius * 0.55, f.radius, Math.hypot(x - f.center[0], z - f.center[1])));
    return w * (0.75 + 0.5 * fbm(x * 0.05 + 7, z * 0.05 - 3, 2));
  };
  const halfW = L.river.width / 2;
  const T = { roll: 2.6, border: 16, ridges: 0, ...L.terrain };

  const height = (x: number, z: number) => {
    let h = (fbm(x * 0.022, z * 0.022) - 0.5) * T.roll + (fbm(x * 0.09 + 11, z * 0.09 + 5, 2) - 0.5) * 0.5;
    if (T.ridges > 0) {
      // sharp ridged noise for volcanic / mountain regions
      const rn = 1 - Math.abs(fbm(x * 0.035 + 31, z * 0.035 - 17, 3) * 2 - 1);
      h += rn * rn * T.ridges;
    }
    for (const hl of L.hills) {
      const d = Math.hypot(x - hl.center[0], z - hl.center[1]) / hl.radius;
      if (d < 1) h += hl.height * (0.5 + 0.5 * Math.cos(Math.PI * d)) * (0.85 + 0.3 * fbm(x * 0.15, z * 0.15, 2));
    }
    // boundary mountains
    const e = Math.max(Math.abs(x), Math.abs(z));
    h += smooth(L.size - 10, L.size + 14, e) * (T.border + fbm(x * 0.06, z * 0.06, 3) * 14);
    // flatten clearings (village etc.) toward a gentle plateau
    const cw = clearing(x, z);
    if (cw > 0) h = h + (0.25 - h) * cw;
    // paths are slightly worn in
    const pd = path(x, z);
    if (pd < 1.5) h -= 0.08 * (1 - smooth(-0.5, 1.5, pd));
    // carve the river and ponds with sloped banks
    const rd = river(x, z);
    if (rd < halfW + 5) {
      const bank = 1 - smooth(halfW - 1.5, halfW + 5, rd);
      h = h + (-1.25 - h) * bank;
    }
    const pd2 = pondDist(x, z);
    if (pd2 < 4) {
      const bank = 1 - smooth(-1.5, 4, pd2);
      h = h + (-1.2 - h) * bank;
    }
    return h;
  };

  const water = (x: number, z: number) => river(x, z) < halfW - 0.6 || pondDist(x, z) < -0.4;
  return { height, path, river, water, onBridge, forest, clearing };
}

const cache = new WeakMap<RegionLayout, Ground>();
export function groundFor(L: RegionLayout): Ground {
  let g = cache.get(L);
  if (!g) cache.set(L, (g = makeGround(L)));
  return g;
}
