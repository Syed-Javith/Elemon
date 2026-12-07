// Player collision: circles (trees, rocks, props, NPCs), oriented boxes (buildings, fences), water (blocked
// except on bridges) and the region bounds. A uniform grid keeps lookups local.
import { scatterCached } from './scatter';
import { groundFor } from './terrain';
import { interiorOf, layoutFor, npcsIn } from './areas';
import type { AreaId, RegionLayout } from './types';

export interface Circle { x: number; z: number; r: number }
export interface Box { x: number; z: number; hx: number; hz: number; rot: number }

const CELL = 8;

export class CollisionWorld {
  private grid = new Map<string, Circle[]>();
  boxes: Box[] = [];
  constructor(
    circles: Circle[],
    boxes: Box[],
    private bounds: { hx: number; hz: number },
    private blockedAt: (x: number, z: number) => boolean = () => false,
  ) {
    for (const c of circles) {
      const k = `${Math.floor(c.x / CELL)},${Math.floor(c.z / CELL)}`;
      const a = this.grid.get(k);
      if (a) a.push(c);
      else this.grid.set(k, [c]);
    }
    this.boxes = boxes;
  }

  private near(x: number, z: number): Circle[] {
    const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL);
    const out: Circle[] = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) out.push(...(this.grid.get(`${gx + i},${gz + j}`) ?? []));
    return out;
  }

  /** Is a body of radius r at (x, z) overlapping anything solid? */
  blocked(x: number, z: number, r: number): boolean {
    if (Math.abs(x) > this.bounds.hx - r || Math.abs(z) > this.bounds.hz - r) return true;
    if (this.blockedAt(x, z)) return true;
    for (const c of this.near(x, z)) if (Math.hypot(x - c.x, z - c.z) < c.r + r) return true;
    for (const b of this.boxes) if (boxPen(b, x, z, r)) return true;
    return false;
  }

  /** Moves from (x, z) by (dx, dz), sliding along obstacles. Returns the new position. */
  move(x: number, z: number, dx: number, dz: number, r: number): [number, number] {
    let nx = x + dx, nz = z + dz;
    // push out of circles and boxes (two iterations handle corners)
    for (let it = 0; it < 2; it++) {
      for (const c of this.near(nx, nz)) {
        const ox = nx - c.x, oz = nz - c.z;
        const d = Math.hypot(ox, oz);
        const min = c.r + r;
        if (d < min && d > 1e-6) {
          nx = c.x + (ox / d) * min;
          nz = c.z + (oz / d) * min;
        }
      }
      for (const b of this.boxes) {
        const p = boxPen(b, nx, nz, r);
        if (p) {
          nx += p[0];
          nz += p[1];
        }
      }
    }
    nx = Math.max(-this.bounds.hx + r, Math.min(this.bounds.hx - r, nx));
    nz = Math.max(-this.bounds.hz + r, Math.min(this.bounds.hz - r, nz));
    // hard blockers (water): slide on one axis or stay
    if (this.blockedAt(nx, nz)) {
      if (!this.blockedAt(nx, z)) return [nx, z];
      if (!this.blockedAt(x, nz)) return [x, nz];
      return [x, z];
    }
    return [nx, nz];
  }
}

/** Penetration vector out of an oriented box, or null. */
function boxPen(b: Box, x: number, z: number, r: number): [number, number] | null {
  const s = Math.sin(b.rot), c = Math.cos(b.rot);
  const dx = x - b.x, dz = z - b.z;
  // world → local (local +z is the building front)
  const lx = dx * c - dz * s, lz = dx * s + dz * c;
  const cx = Math.max(-b.hx, Math.min(b.hx, lx)), cz = Math.max(-b.hz, Math.min(b.hz, lz));
  let ox = lx - cx, oz = lz - cz;
  const d = Math.hypot(ox, oz);
  if (d >= r) return null;
  let px: number, pz: number;
  if (d > 1e-6) {
    px = (ox / d) * (r - d);
    pz = (oz / d) * (r - d);
  } else {
    // centre inside the box: push out along the shallowest axis
    const ex = b.hx - Math.abs(lx), ez = b.hz - Math.abs(lz);
    if (ex < ez) {
      ox = Math.sign(lx) || 1;
      px = ox * (ex + r);
      pz = 0;
    } else {
      oz = Math.sign(lz) || 1;
      px = 0;
      pz = oz * (ez + r);
    }
  }
  // local → world
  return [px * c + pz * s, -px * s + pz * c];
}

function outdoorWorld(L: RegionLayout): CollisionWorld {
  const sc = scatterCached(L);
  const G = groundFor(L);
  const circles: Circle[] = [
    ...sc.trees.map((t) => ({ x: t.x, z: t.z, r: 0.45 * t.s + 0.15 })),
    ...sc.rocks.filter((k) => k.s > 0.55).map((k) => ({ x: k.x, z: k.z, r: k.s * 0.75 })),
  ];
  const boxes: Box[] = L.buildings.map((b) => ({ x: b.pos[0], z: b.pos[1], hx: b.size[0] / 2, hz: b.size[2] / 2, rot: b.rot }));
  for (const p of L.props) {
    switch (p.kind) {
      case 'well': circles.push({ x: p.pos[0], z: p.pos[1], r: 1.2 }); break;
      case 'lamp': case 'sign': circles.push({ x: p.pos[0], z: p.pos[1], r: 0.25 }); break;
      case 'statue': circles.push({ x: p.pos[0], z: p.pos[1], r: 11 }); break;
      case 'bench': boxes.push({ x: p.pos[0], z: p.pos[1], hx: 0.9, hz: 0.3, rot: p.rot ?? 0 }); break;
      case 'crate': circles.push({ x: p.pos[0], z: p.pos[1], r: 0.55 }); break;
      case 'fence': boxes.push({ x: p.pos[0], z: p.pos[1], hx: (p.len ?? 4) / 2, hz: 0.12, rot: p.rot ?? 0 }); break;
      case 'arch': circles.push({ x: p.pos[0] - 2.6, z: p.pos[1], r: 0.6 }, { x: p.pos[0] + 2.6, z: p.pos[1], r: 0.6 }); break;
      case 'ruin': for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; circles.push({ x: p.pos[0] + Math.cos(a) * 4.2, z: p.pos[1] + Math.sin(a) * 4.2, r: 0.7 }); } break;
      case 'log': boxes.push({ x: p.pos[0], z: p.pos[1], hx: 5, hz: 0.9, rot: p.rot ?? 0 }); break;
      case 'gate': circles.push({ x: p.pos[0], z: p.pos[1] - 3, r: 0.5 }, { x: p.pos[0], z: p.pos[1] + 3, r: 0.5 }); break;
      default: break;
    }
  }
  for (const b of L.blockers ?? []) boxes.push({ x: b.pos[0], z: b.pos[1], hx: b.half[0], hz: b.half[1], rot: b.rot });
  return new CollisionWorld(circles, boxes, { hx: L.size, hz: L.size }, (x, z) => G.water(x, z) && !G.onBridge(x, z));
}

/** Fixed furniture of each interior (its NPCs are added automatically). */
const INTERIOR_SOLIDS: Record<string, { circles: Circle[]; boxes: Box[] }> = {
  training: {
    circles: [
      { x: 8, z: -6.5, r: 0.6 }, { x: 10.5, z: -6.5, r: 0.6 }, { x: 5.5, z: -6.5, r: 0.6 }, // dummies
      { x: 12.4, z: 3.5, r: 0.8 }, // terminal
      { x: -12.5, z: 8.5, r: 0.7 }, { x: 12.5, z: 8.5, r: 0.7 }, // plants
    ],
    boxes: [
      { x: 0, z: -8.2, hx: 4, hz: 0.5, rot: 0 }, // counter
      { x: -10, z: 9.2, hx: 2, hz: 0.6, rot: 0 }, // bench
    ],
  },
};

export function registerInteriorSolids(id: string, solids: { circles: Circle[]; boxes: Box[] }) {
  INTERIOR_SOLIDS[id] = solids;
  worlds.delete(id);
}

function interiorWorld(area: AreaId): CollisionWorld {
  const def = interiorOf(area)!;
  const s = INTERIOR_SOLIDS[area] ?? { circles: [], boxes: [] };
  const circles = [...s.circles];
  for (const n of npcsIn(area)) circles.push({ x: n.pos[0], z: n.pos[1], r: 0.45 });
  return new CollisionWorld(circles, [...s.boxes], { hx: def.half[0] - 0.4, hz: def.half[1] - 0.4 });
}

const worlds = new Map<AreaId, CollisionWorld>();
export function collisionFor(area: AreaId): CollisionWorld {
  let w = worlds.get(area);
  if (!w) {
    w = interiorOf(area) ? interiorWorld(area) : outdoorWorld(layoutFor(area));
    worlds.set(area, w);
  }
  return w;
}
