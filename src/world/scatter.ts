// Deterministic placement of trees, rocks, bushes, flowers and grass for a region. Rendering instances them;
// collision uses the tree trunks and rocks. Same seed → same world every visit.
import { groundFor } from './terrain';
import type { RegionLayout, V2 } from './types';

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface TreeInst { x: number; z: number; y: number; s: number; rot: number; kind: 'round' | 'pine'; tint: number }
export interface RockInst { x: number; z: number; y: number; s: number; rot: number; tint: number }
export interface SmallInst { x: number; z: number; y: number; s: number; rot: number; tint: number }

export interface Scatter {
  trees: TreeInst[];
  rocks: RockInst[];
  bushes: SmallInst[];
  flowers: SmallInst[];
  grass: SmallInst[];
  tallGrass: SmallInst[];
}

/** True if p is inside a building footprint grown by `pad`. */
function inBuilding(L: RegionLayout, x: number, z: number, pad: number) {
  return L.buildings.some((b) => {
    const dx = x - b.pos[0], dz = z - b.pos[1];
    const s = Math.sin(b.rot), c = Math.cos(b.rot);
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    return Math.abs(lx) < b.size[0] / 2 + pad && Math.abs(lz) < b.size[2] / 2 + pad + 2;
  });
}
const nearProp = (L: RegionLayout, x: number, z: number, r: number) => L.props.some((p) => Math.hypot(x - p.pos[0], z - p.pos[1]) < r + (p.kind === 'statue' ? 8 : p.kind === 'fence' ? (p.len ?? 4) / 2 : 0));
const nearNpc = (L: RegionLayout, x: number, z: number, r: number) => L.npcs.some((n) => n.area === L.area && Math.hypot(x - n.pos[0], z - n.pos[1]) < r);
const habitatW = (L: RegionLayout, x: number, z: number) => {
  let w = 0;
  for (const h of L.habitats) w = Math.max(w, 1 - Math.hypot(x - h.center[0], z - h.center[1]) / h.radius);
  return w;
};
const grassHabitat = (L: RegionLayout, x: number, z: number) =>
  L.habitats.some((h) => (h.kind === 'grass' || h.kind === 'river') && Math.hypot(x - h.center[0], z - h.center[1]) < h.radius);

export function scatterFor(L: RegionLayout, seed = 1337): Scatter {
  const G = groundFor(L);
  const r = rng(seed);
  const V = L.biome.veg;
  const S = L.size + 8;
  const out: Scatter = { trees: [], rocks: [], bushes: [], flowers: [], grass: [], tallGrass: [] };
  const blocked = (x: number, z: number, pathPad: number, pad: number) =>
    G.path(x, z) < pathPad || G.river(x, z) < L.river.width / 2 + 2.2 || G.water(x, z) || inBuilding(L, x, z, pad) || nearProp(L, x, z, pad + 1) || nearNpc(L, x, z, pad + 1.5);

  // trees
  for (let gx = -S; gx < S; gx += 4.1)
    for (let gz = -S; gz < S; gz += 4.1) {
      const x = gx + (r() - 0.5) * 3.4, z = gz + (r() - 0.5) * 3.4;
      const edge = Math.max(Math.abs(x), Math.abs(z)) > L.size - 6;
      const p = (edge ? 0.55 : G.forest(x, z) * 0.9 + 0.025) * V.trees;
      if (r() > p) continue;
      if (blocked(x, z, 2.2, 2.5) || G.clearing(x, z) > 0.2 || habitatW(L, x, z) > 0.35) continue;
      const y = G.height(x, z);
      out.trees.push({ x, z, y, s: 0.8 + r() * 0.65, rot: r() * Math.PI * 2, kind: y > 2.5 || z < -50 || r() < V.pineBias ? 'pine' : 'round', tint: r() });
    }
  // rocks: more on hills and in rocky habitats
  for (let gx = -S; gx < S; gx += 7.5)
    for (let gz = -S; gz < S; gz += 7.5) {
      const x = gx + (r() - 0.5) * 6, z = gz + (r() - 0.5) * 6;
      const y = G.height(x, z);
      const rocky = L.habitats.some((h) => h.kind === 'rocky' && Math.hypot(x - h.center[0], z - h.center[1]) < h.radius + 8);
      const p = (rocky ? 0.75 : y > 2 ? 0.35 : 0.07) * V.rocks;
      if (r() > p || blocked(x, z, 1.2, 2) || G.clearing(x, z) > 0.5) continue;
      out.rocks.push({ x, z, y, s: (rocky ? 0.6 : 0.4) + r() * (rocky ? 1.1 : 0.8), rot: r() * Math.PI * 2, tint: r() });
    }
  // bushes along forest edges and around the village
  for (let gx = -S; gx < S; gx += 5)
    for (let gz = -S; gz < S; gz += 5) {
      const x = gx + (r() - 0.5) * 4, z = gz + (r() - 0.5) * 4;
      const f = G.forest(x, z);
      const sd = Math.hypot(x - L.settlement[0], z - L.settlement[1]);
      const village = sd < 30 && sd > 20;
      const p = (f > 0.1 && f < 0.7 ? 0.45 : village ? 0.35 : 0.05) * V.bushes;
      if (r() > p || blocked(x, z, 1.4, 1.5)) continue;
      out.bushes.push({ x, z, y: G.height(x, z), s: 0.6 + r() * 0.6, rot: r() * Math.PI * 2, tint: r() });
    }
  // flowers: clustered patches in open meadow
  for (let i = 0; i < Math.round(260 * V.flowers); i++) {
    const cx = (r() - 0.5) * 2 * L.size, cz = (r() - 0.5) * 2 * L.size;
    if (G.forest(cx, cz) > 0.5) continue;
    const n = 4 + Math.floor(r() * 8);
    const tint = r();
    for (let k = 0; k < n; k++) {
      const x = cx + (r() - 0.5) * 4, z = cz + (r() - 0.5) * 4;
      if (G.path(x, z) < 0.3 || G.water(x, z) || G.river(x, z) < L.river.width / 2 + 0.5 || inBuilding(L, x, z, 0.5)) continue;
      out.flowers.push({ x, z, y: G.height(x, z), s: 0.7 + r() * 0.6, rot: r() * Math.PI * 2, tint });
    }
  }
  // grass tufts: everywhere off-path; tall grass in grass habitats
  for (let i = 0; i < Math.round(26000 * V.grassAmount); i++) {
    const x = (r() - 0.5) * 2 * (L.size + 4), z = (r() - 0.5) * 2 * (L.size + 4);
    if (G.path(x, z) < 0.2 || G.water(x, z) || G.river(x, z) < L.river.width / 2 + 0.3 || inBuilding(L, x, z, 0.2)) continue;
    const y = G.height(x, z);
    if (y > 9) continue;
    if (grassHabitat(L, x, z)) out.tallGrass.push({ x, z, y, s: 0.9 + r() * 0.6, rot: r() * Math.PI, tint: r() });
    else if (r() < 0.75) out.grass.push({ x, z, y, s: 0.6 + r() * 0.6, rot: r() * Math.PI, tint: r() });
  }
  // extra tall grass density inside habitats
  for (const h of L.habitats)
    if (h.kind === 'grass' || h.kind === 'river')
      for (let i = 0; i < h.radius * h.radius * 9 * Math.min(1, V.grassAmount * 2); i++) {
        const a = r() * Math.PI * 2, d = Math.sqrt(r()) * h.radius;
        const x = h.center[0] + Math.cos(a) * d, z = h.center[1] + Math.sin(a) * d;
        if (G.water(x, z) || G.river(x, z) < L.river.width / 2 + 0.3 || G.path(x, z) < 0.2) continue;
        out.tallGrass.push({ x, z, y: G.height(x, z), s: 0.9 + r() * 0.6, rot: r() * Math.PI, tint: r() });
      }
  return out;
}

const cached = new WeakMap<RegionLayout, Scatter>();
export function scatterCached(L: RegionLayout): Scatter {
  let s = cached.get(L);
  if (!s) cached.set(L, (s = scatterFor(L)));
  return s;
}

export type { V2 };
