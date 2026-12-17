// Signed-distance sculpting + surface-nets meshing.
// A creature is described as smooth-blended volumes; this module turns that field into one
// continuous, watertight mesh and bakes per-vertex colour, roughness, glow, AO and skin weights.
// Pure TypeScript (no DOM, no three) so it runs in a Web Worker and in unit tests.

export type V3 = [number, number, number];

export interface BoneDef {
  name: string;
  parent: number; // -1 for the root
  pos: V3; // rest position in model space
}

interface PrimBase {
  op: 'add' | 'sub' | 'paint';
  k: number; // blend radius
  bone: number;
  color: V3; // linear RGB
  rough: number;
  glow: number;
  soft: number; // colour/attribute transition width
  surf: number; // index into SURFACES
  noiseAmp: number;
  noiseFreq: number;
  min: V3; // culling box (already expanded)
  max: V3;
}
interface EllipsoidPrim extends PrimBase {
  type: 'ellipsoid';
  c: V3;
  r: V3;
  m: number[] | null; // world→local rotation, row-major 3x3
}
interface ConePrim extends PrimBase {
  type: 'cone';
  a: V3;
  ba: V3; // b - a (flattened)
  ra: number;
  rb: number;
  flatN: V3 | null;
  flatF: number;
}
interface TriPrim extends PrimBase {
  type: 'tri';
  a: V3; b: V3; c: V3;
  thick: number;
}
export type Prim = EllipsoidPrim | ConePrim | TriPrim;

export interface PrimOpts {
  bone: string;
  color: string;
  k?: number;
  /** 'paint' leaves the shape alone and only tints what was added before it (spots, stripes, shading). */
  op?: 'add' | 'sub' | 'paint';
  rough?: number;
  glow?: number;
  /** Euler XYZ rotation (radians) for ellipsoids. */
  rot?: V3;
  /** Flatten a cone along unit axis n by factor f (> 1 = thinner). */
  flat?: { n: V3; f: number };
  /** Colour transition width; defaults from the blend radius. */
  soft?: number;
  /** Shading family for the body shader (defaults to the builder's). */
  surf?: Surface;
  /** Lumpy surface: value-noise displacement of the distance. */
  noise?: { amp: number; freq: number };
}

export const SURFACES = ['fur', 'scale', 'shell', 'rock', 'leaf', 'ghost'] as const;
export type Surface = (typeof SURFACES)[number];

const BIG = 1e9;

export function srgbToLinear(hex: string): V3 {
  const n = parseInt(hex.replace('#', ''), 16);
  const ch = (v: number) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return [ch((n >> 16) & 255), ch((n >> 8) & 255), ch(n & 255)];
}

function eulerToInverseMatrix([x, y, z]: V3): number[] {
  // R = Rz * Ry * Rx (three.js 'XYZ' order); inverse = transpose.
  const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
  const r = [
    cy * cz, sx * sy * cz - cx * sz, cx * sy * cz + sx * sz,
    cy * sz, sx * sy * sz + cx * cz, cx * sy * sz - sx * cz,
    -sy, sx * cy, cx * cy,
  ];
  return [r[0], r[3], r[6], r[1], r[4], r[7], r[2], r[5], r[8]];
}

// ---------------------------------------------------------------- distance functions

function sdEllipsoid(p: EllipsoidPrim, px: number, py: number, pz: number): number {
  let x = px - p.c[0], y = py - p.c[1], z = pz - p.c[2];
  if (p.m) {
    const m = p.m;
    const lx = m[0] * x + m[1] * y + m[2] * z;
    const ly = m[3] * x + m[4] * y + m[5] * z;
    const lz = m[6] * x + m[7] * y + m[8] * z;
    x = lx; y = ly; z = lz;
  }
  const [rx, ry, rz] = p.r;
  const k0 = Math.sqrt((x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2);
  const k1 = Math.sqrt((x / (rx * rx)) ** 2 + (y / (ry * ry)) ** 2 + (z / (rz * rz)) ** 2);
  if (k1 < 1e-9) return -Math.min(rx, ry, rz);
  return (k0 * (k0 - 1)) / k1;
}

// Exact round cone between two points (Inigo Quilez).
function sdRoundCone(x: number, y0: number, z0: number, bx: number, by: number, bz: number, r1: number, r2: number): number {
  const l2 = bx * bx + by * by + bz * bz;
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const y = x * bx + y0 * by + z0 * bz;
  const z = y - l2;
  const qx = x * l2 - bx * y, qy = y0 * l2 - by * y, qz = z0 * l2 - bz * y;
  const x2 = qx * qx + qy * qy + qz * qz;
  const y2 = y * y * l2;
  const z2 = z * z * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}

function sdCone(p: ConePrim, px: number, py: number, pz: number): number {
  let x = px - p.a[0], y = py - p.a[1], z = pz - p.a[2];
  if (p.flatN) {
    const n = p.flatN;
    const s = (x * n[0] + y * n[1] + z * n[2]) * (p.flatF - 1);
    x += n[0] * s; y += n[1] * s; z += n[2] * s;
    return sdRoundCone(x, y, z, p.ba[0], p.ba[1], p.ba[2], p.ra, p.rb) / p.flatF;
  }
  return sdRoundCone(x, y, z, p.ba[0], p.ba[1], p.ba[2], p.ra, p.rb);
}

// Deterministic 3D value noise in [-1, 1] for lumpy surfaces.
function hash3(x: number, y: number, z: number): number {
  let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
export function valueNoise(x: number, y: number, z: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  const n = l(
    l(l(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u), l(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u), v),
    l(l(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u), l(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u), v),
    w,
  );
  return n * 2 - 1;
}

// Exact unsigned distance to a triangle (Inigo Quilez), minus a thickness: a thin membrane.
function sdTri(t: TriPrim, px: number, py: number, pz: number): number {
  const [ax, ay, az] = t.a, [bx, by, bz] = t.b, [cx, cy, cz] = t.c;
  const bax = bx - ax, bay = by - ay, baz = bz - az, pax = px - ax, pay = py - ay, paz = pz - az;
  const cbx = cx - bx, cby = cy - by, cbz = cz - bz, pbx = px - bx, pby = py - by, pbz = pz - bz;
  const acx = ax - cx, acy = ay - cy, acz = az - cz, pcx = px - cx, pcy = py - cy, pcz = pz - cz;
  const nx = bay * acz - baz * acy, ny = baz * acx - bax * acz, nz = bax * acy - bay * acx;
  const sgn = (ux: number, uy: number, uz: number, qx: number, qy: number, qz: number) => {
    const cx_ = uy * nz - uz * ny, cy_ = uz * nx - ux * nz, cz_ = ux * ny - uy * nx;
    return Math.sign(cx_ * qx + cy_ * qy + cz_ * qz);
  };
  let d2: number;
  if (sgn(bax, bay, baz, pax, pay, paz) + sgn(cbx, cby, cbz, pbx, pby, pbz) + sgn(acx, acy, acz, pcx, pcy, pcz) < 2) {
    const seg = (ux: number, uy: number, uz: number, qx: number, qy: number, qz: number) => {
      const t_ = Math.max(0, Math.min(1, (ux * qx + uy * qy + uz * qz) / (ux * ux + uy * uy + uz * uz)));
      const dx = ux * t_ - qx, dy = uy * t_ - qy, dz = uz * t_ - qz;
      return dx * dx + dy * dy + dz * dz;
    };
    d2 = Math.min(seg(bax, bay, baz, pax, pay, paz), seg(cbx, cby, cbz, pbx, pby, pbz), seg(acx, acy, acz, pcx, pcy, pcz));
  } else {
    const dn = nx * pax + ny * pay + nz * paz;
    d2 = (dn * dn) / (nx * nx + ny * ny + nz * nz);
  }
  return Math.sqrt(d2) - t.thick;
}

export function primDistance(p: Prim, x: number, y: number, z: number): number {
  const d = p.type === 'ellipsoid' ? sdEllipsoid(p, x, y, z) : p.type === 'cone' ? sdCone(p, x, y, z) : sdTri(p, x, y, z);
  if (p.noiseAmp === 0) return d;
  const f = p.noiseFreq;
  return d + p.noiseAmp * (valueNoise(x * f, y * f, z * f) * 0.7 + valueNoise(x * f * 2.3 + 5, y * f * 2.3, z * f * 2.3) * 0.3);
}

function smin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
function smax(a: number, b: number, k: number): number {
  return -smin(-a, -b, k);
}

const inBox = (p: Prim, x: number, y: number, z: number) =>
  x >= p.min[0] && x <= p.max[0] && y >= p.min[1] && y <= p.max[1] && z >= p.min[2] && z <= p.max[2];

/** Evaluate the sculpt at a point. `subset` (prim indices, in order) narrows the work. */
export function evalField(prims: Prim[], x: number, y: number, z: number, subset?: ArrayLike<number>, subsetLen?: number): number {
  let d = BIG;
  const n = subset ? (subsetLen ?? subset.length) : prims.length;
  for (let j = 0; j < n; j++) {
    const p = prims[subset ? subset[j] : j];
    if (p.op === 'paint' || !inBox(p, x, y, z)) continue;
    const di = primDistance(p, x, y, z);
    if (p.op === 'add') d = p.k > 0 ? smin(d, di, p.k) : Math.min(d, di);
    else d = p.k > 0 ? smax(d, -di, p.k) : Math.max(d, -di);
  }
  return d;
}

/** Uniform-grid index: each cell lists (in order) the primitives whose boxes touch it. */
export class FieldIndex {
  private lists: (Int32Array | null)[];
  private lo: V3;
  private n: V3;
  constructor(private prims: Prim[], private g = 0.06) {
    const lo: V3 = [BIG, BIG, BIG], hi: V3 = [-BIG, -BIG, -BIG];
    for (const p of prims) for (let a = 0; a < 3; a++) {
      lo[a] = Math.min(lo[a], p.min[a]);
      hi[a] = Math.max(hi[a], p.max[a]);
    }
    this.lo = lo;
    this.n = [0, 1, 2].map((a) => Math.max(1, Math.ceil((hi[a] - lo[a]) / g))) as V3;
    const [nx, ny, nz] = this.n;
    const tmp: number[][] = Array.from({ length: nx * ny * nz }, () => []);
    prims.forEach((p, q) => {
      const c0 = [0, 1, 2].map((a) => Math.max(0, Math.floor((p.min[a] - lo[a]) / g)));
      const c1 = [0, 1, 2].map((a) => Math.min(this.n[a] - 1, Math.floor((p.max[a] - lo[a]) / g)));
      for (let k = c0[2]; k <= c1[2]; k++)
        for (let j = c0[1]; j <= c1[1]; j++)
          for (let i = c0[0]; i <= c1[0]; i++) tmp[i + nx * (j + ny * k)].push(q);
    });
    this.lists = tmp.map((l) => (l.length ? Int32Array.from(l) : null));
  }
  eval(x: number, y: number, z: number): number {
    const i = Math.floor((x - this.lo[0]) / this.g), j = Math.floor((y - this.lo[1]) / this.g), k = Math.floor((z - this.lo[2]) / this.g);
    const [nx, ny, nz] = this.n;
    if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return BIG;
    const l = this.lists[i + nx * (j + ny * k)];
    return l ? evalField(this.prims, x, y, z, l, l.length) : BIG;
  }
  /** Primitive indices whose boxes may contain (x, y, z). */
  near(x: number, y: number, z: number): Int32Array | null {
    const i = Math.floor((x - this.lo[0]) / this.g), j = Math.floor((y - this.lo[1]) / this.g), k = Math.floor((z - this.lo[2]) / this.g);
    const [nx, ny, nz] = this.n;
    if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return null;
    return this.lists[i + nx * (j + ny * k)];
  }
}

// ---------------------------------------------------------------- builder

export class SculptBuilder {
  prims: Prim[] = [];
  bones: BoneDef[] = [];
  private boneIndex = new Map<string, number>();
  /** Roughness for primitives that don't set their own. */
  rough = 0.8;
  /** Culling margin added to every primitive box (set ≥ 2 cells). */
  /** Surface used when a primitive does not name one. */
  surf: Surface = 'fur';
  constructor(private margin = 0.04) {}

  bone(name: string, parent: string | null, pos: V3): this {
    const pi = parent === null ? -1 : this.boneIndex.get(parent);
    if (pi === undefined) throw new Error(`Unknown parent bone ${parent}`);
    this.boneIndex.set(name, this.bones.length);
    this.bones.push({ name, parent: pi, pos });
    return this;
  }

  private base(o: PrimOpts, lo: V3, hi: V3): PrimBase {
    const bone = this.boneIndex.get(o.bone);
    if (bone === undefined) throw new Error(`Unknown bone ${o.bone}`);
    const k = o.k ?? 0.02;
    const noiseAmp = o.noise?.amp ?? 0;
    const e = k + this.margin + noiseAmp;
    return {
      op: o.op ?? 'add',
      k,
      bone,
      color: srgbToLinear(o.color),
      rough: o.rough ?? this.rough,
      glow: o.glow ?? 0,
      soft: o.soft ?? Math.max(0.005, k * 0.35),
      surf: SURFACES.indexOf(o.surf ?? this.surf),
      noiseAmp,
      noiseFreq: o.noise?.freq ?? 1,
      min: [lo[0] - e, lo[1] - e, lo[2] - e],
      max: [hi[0] + e, hi[1] + e, hi[2] + e],
    };
  }

  ellipsoid(c: V3, r: V3, o: PrimOpts): this {
    const m = Math.max(...r);
    this.prims.push({
      ...this.base(o, [c[0] - m, c[1] - m, c[2] - m], [c[0] + m, c[1] + m, c[2] + m]),
      type: 'ellipsoid',
      c,
      r,
      m: o.rot ? eulerToInverseMatrix(o.rot) : null,
    });
    return this;
  }

  /** Tint the surface inside an ellipsoid without changing the shape. */
  paint(c: V3, r: V3, color: string, o: Partial<Omit<PrimOpts, 'op' | 'color'>> = {}): this {
    // paint never skins anything, so the bone is only a formality
    return this.ellipsoid(c, r, { bone: this.bones[0].name, soft: 0.008, ...o, k: 0.03, color, op: 'paint' });
  }

  sphere(c: V3, r: number, o: PrimOpts): this {
    return this.ellipsoid(c, [r, r, r], o);
  }

  cone(a: V3, b: V3, ra: number, rb: number, o: PrimOpts): this {
    let ba: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    let flatN: V3 | null = null;
    const flatF = o.flat?.f ?? 1;
    if (o.flat) {
      const n = o.flat.n;
      const len = Math.hypot(...n);
      flatN = [n[0] / len, n[1] / len, n[2] / len];
      const s = (ba[0] * flatN[0] + ba[1] * flatN[1] + ba[2] * flatN[2]) * (flatF - 1);
      ba = [ba[0] + flatN[0] * s, ba[1] + flatN[1] * s, ba[2] + flatN[2] * s];
    }
    const lo: V3 = [Math.min(a[0] - ra, b[0] - rb), Math.min(a[1] - ra, b[1] - rb), Math.min(a[2] - ra, b[2] - rb)];
    const hi: V3 = [Math.max(a[0] + ra, b[0] + rb), Math.max(a[1] + ra, b[1] + rb), Math.max(a[2] + ra, b[2] + rb)];
    this.prims.push({ ...this.base(o, lo, hi), type: 'cone', a, ba, ra, rb, flatN, flatF });
    return this;
  }

  /** Thin membrane through three points (wings, fins, leaves). */
  tri(a: V3, b: V3, c: V3, thick: number, o: PrimOpts): this {
    const lo: V3 = [0, 1, 2].map((i) => Math.min(a[i], b[i], c[i]) - thick) as V3;
    const hi: V3 = [0, 1, 2].map((i) => Math.max(a[i], b[i], c[i]) + thick) as V3;
    this.prims.push({ ...this.base(o, lo, hi), type: 'tri', a, b, c, thick });
    return this;
  }

  /** Height of the current surface above (x, z), found by bisection from yTop downwards. */
  surfaceY(x: number, z: number, yTop = 2, yBottom = 0): number {
    // march down to the first inside sample, then bisect between it and the step above
    let hi = yTop, lo = yBottom;
    let found = false;
    for (let y = yTop; y >= yBottom; y -= 0.01) {
      if (evalField(this.prims, x, y, z) <= 0) {
        lo = y;
        hi = y + 0.01;
        found = true;
        break;
      }
    }
    if (!found) return yBottom;
    for (let i = 0; i < 30; i++) {
      const mid = (hi + lo) / 2;
      if (evalField(this.prims, x, mid, z) > 0) hi = mid;
      else lo = mid;
    }
    return (hi + lo) / 2;
  }
}

// ---------------------------------------------------------------- meshing

export interface SculptMesh {
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  rough: Float32Array;
  glow: Float32Array;
  /** Surface weights: (fur, scale, shell) and (rock, leaf, ghost). */
  surfA: Float32Array;
  surfB: Float32Array;
  skinIndex: Uint16Array;
  skinWeight: Float32Array;
  index: Uint32Array;
  bones: BoneDef[];
  bounds: { min: V3; max: V3 };
}

export interface MeshOptions {
  cell: number;
  /** Width of the skin-weight falloff between neighbouring bones. */
  skinSoft?: number;
  /** Strength of baked ambient occlusion, 0..1. */
  ao?: number;
}

export function meshSculpt(prims: Prim[], bones: BoneDef[], opts: MeshOptions): SculptMesh {
  const h = opts.cell;
  const adds = prims.filter((p) => p.op === 'add');
  const lo: V3 = [BIG, BIG, BIG];
  const hi: V3 = [-BIG, -BIG, -BIG];
  for (const p of adds) for (let a = 0; a < 3; a++) {
    lo[a] = Math.min(lo[a], p.min[a]);
    hi[a] = Math.max(hi[a], p.max[a]);
  }
  for (let a = 0; a < 3; a++) {
    lo[a] -= 2 * h;
    hi[a] += 2 * h;
  }
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1;
  const ny = Math.ceil((hi[1] - lo[1]) / h) + 1;
  const nz = Math.ceil((hi[2] - lo[2]) / h) + 1;
  const field = new Float32Array(nx * ny * nz);
  const gi = (i: number, j: number, k: number) => i + nx * (j + ny * k);

  const fi = new FieldIndex(prims);
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) field[gi(i, j, k)] = fi.eval(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);

  // Surface nets: one vertex per sign-changing cell.
  const cx = nx - 1, cy = ny - 1, cz = nz - 1;
  const cellVert = new Int32Array(cx * cy * cz).fill(-1);
  const ci = (i: number, j: number, k: number) => i + cx * (j + cy * k);
  const pos: number[] = [];
  const corner = new Float32Array(8);
  const EDGES = [
    [0, 1], [2, 3], [4, 5], [6, 7], // x
    [0, 2], [1, 3], [4, 6], [5, 7], // y
    [0, 4], [1, 5], [2, 6], [3, 7], // z
  ];
  const off = (c: number): V3 => [c & 1, (c >> 1) & 1, (c >> 2) & 1];
  for (let k = 0; k < cz; k++)
    for (let j = 0; j < cy; j++)
      for (let i = 0; i < cx; i++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          const [a, b, d] = off(c);
          const v = field[gi(i + a, j + b, k + d)];
          corner[c] = v;
          if (v < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        let sx = 0, sy = 0, sz = 0, n = 0;
        for (const [e0, e1] of EDGES) {
          const v0 = corner[e0], v1 = corner[e1];
          if (v0 < 0 === v1 < 0) continue;
          const t = v0 / (v0 - v1);
          const a0 = off(e0), a1 = off(e1);
          sx += a0[0] + (a1[0] - a0[0]) * t;
          sy += a0[1] + (a1[1] - a0[1]) * t;
          sz += a0[2] + (a1[2] - a0[2]) * t;
          n++;
        }
        cellVert[ci(i, j, k)] = pos.length / 3;
        pos.push(lo[0] + (i + sx / n) * h, lo[1] + (j + sy / n) * h, lo[2] + (k + sz / n) * h);
      }

  // Quads around every sign-changing grid edge.
  const tris: number[] = [];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) [b, d] = [d, b];
    // split along the shorter diagonal
    const dac = dist2(pos, a, c), dbd = dist2(pos, b, d);
    if (dac <= dbd) tris.push(a, b, c, a, c, d);
    else tris.push(a, b, d, b, c, d);
  };
  for (let k = 1; k < cz; k++)
    for (let j = 1; j < cy; j++)
      for (let i = 1; i < cx; i++) {
        const v0 = field[gi(i, j, k)] < 0;
        if (v0 !== field[gi(i + 1, j, k)] < 0)
          quad(cellVert[ci(i, j - 1, k - 1)], cellVert[ci(i, j, k - 1)], cellVert[ci(i, j, k)], cellVert[ci(i, j - 1, k)], !v0);
        if (v0 !== field[gi(i, j + 1, k)] < 0)
          quad(cellVert[ci(i - 1, j, k - 1)], cellVert[ci(i - 1, j, k)], cellVert[ci(i, j, k)], cellVert[ci(i, j, k - 1)], !v0);
        if (v0 !== field[gi(i, j, k + 1)] < 0)
          quad(cellVert[ci(i - 1, j - 1, k)], cellVert[ci(i, j - 1, k)], cellVert[ci(i, j, k)], cellVert[ci(i - 1, j, k)], !v0);
      }

  const vcount = pos.length / 3;
  const positions = new Float32Array(pos);
  const index = new Uint32Array(tris);

  // Make winding outward (positive signed volume).
  if (signedVolume(positions, index) < 0) for (let t = 0; t < index.length; t += 3) [index[t + 1], index[t + 2]] = [index[t + 2], index[t + 1]];

  // Project vertices onto the true surface; normals from the gradient.
  const f = (x: number, y: number, z: number) => fi.eval(x, y, z);
  const normals = new Float32Array(vcount * 3);
  const eps = h * 0.25;
  const grad = (x: number, y: number, z: number): V3 => [
    f(x + eps, y, z) - f(x - eps, y, z),
    f(x, y + eps, z) - f(x, y - eps, z),
    f(x, y, z + eps) - f(x, y, z - eps),
  ];
  for (let v = 0; v < vcount; v++) {
    let x = positions[v * 3], y = positions[v * 3 + 1], z = positions[v * 3 + 2];
    for (let it = 0; it < 2; it++) {
      const d = f(x, y, z);
      const g = grad(x, y, z);
      const g2 = (g[0] * g[0] + g[1] * g[1] + g[2] * g[2]) / (4 * eps * eps);
      if (g2 < 1e-12) break;
      let s = d / g2 / (2 * eps);
      const step = Math.abs(s) * Math.sqrt(g2);
      if (step > h * 0.75) s *= (h * 0.75) / step;
      x -= g[0] * s; y -= g[1] * s; z -= g[2] * s;
    }
    positions[v * 3] = x; positions[v * 3 + 1] = y; positions[v * 3 + 2] = z;
    const g = grad(x, y, z);
    const len = Math.hypot(g[0], g[1], g[2]) || 1;
    normals[v * 3] = g[0] / len; normals[v * 3 + 1] = g[1] / len; normals[v * 3 + 2] = g[2] / len;
  }

  // Bake attributes from primitive ownership.
  const colors = new Float32Array(vcount * 3);
  const rough = new Float32Array(vcount);
  const glow = new Float32Array(vcount);
  const surfA = new Float32Array(vcount * 3);
  const surfB = new Float32Array(vcount * 3);
  const surfW = new Float64Array(SURFACES.length);
  const skinIndex = new Uint16Array(vcount * 4);
  const skinWeight = new Float32Array(vcount * 4);
  const skinSoft = opts.skinSoft ?? 0.03;
  const aoAmt = opts.ao ?? 0.6;
  const dists = new Float64Array(prims.length);
  const boneW = new Float64Array(bones.length);
  const AO_STEPS = [0.012, 0.03, 0.055, 0.085, 0.12];
  const bmin: V3 = [BIG, BIG, BIG], bmax: V3 = [-BIG, -BIG, -BIG];

  for (let v = 0; v < vcount; v++) {
    const x = positions[v * 3], y = positions[v * 3 + 1], z = positions[v * 3 + 2];
    bmin[0] = Math.min(bmin[0], x); bmin[1] = Math.min(bmin[1], y); bmin[2] = Math.min(bmin[2], z);
    bmax[0] = Math.max(bmax[0], x); bmax[1] = Math.max(bmax[1], y); bmax[2] = Math.max(bmax[2], z);
    let emin = BIG;
    dists.fill(BIG);
    const near = fi.near(x, y, z);
    const nn = near ? near.length : 0;
    for (let w = 0; w < nn; w++) {
      const q = near![w];
      const p = prims[q];
      if (!inBox(p, x, y, z)) continue;
      const d = primDistance(p, x, y, z);
      if (p.op === 'paint') {
        dists[q] = d;
        continue;
      }
      const e = Math.abs(d);
      dists[q] = e;
      if (e < emin) emin = e;
    }
    let wsum = 0, r = 0, g = 0, b = 0, ro = 0, gl = 0;
    boneW.fill(0);
    surfW.fill(0);
    for (let w = 0; w < nn; w++) {
      const q = near![w];
      const e = dists[q];
      if (e >= BIG) continue;
      const p = prims[q];
      if (p.op === 'paint') {
        // layered over everything accumulated so far; later volumes stay unpainted
        const u = Math.max(0, Math.min(1, 0.5 - e / (2 * p.soft)));
        const t = u * u * (3 - 2 * u), keep = 1 - t, add = t * wsum;
        r = r * keep + p.color[0] * add; g = g * keep + p.color[1] * add; b = b * keep + p.color[2] * add;
        ro = ro * keep + p.rough * add; gl = gl * keep + p.glow * add;
        continue;
      }
      const wc = Math.exp(-(e - emin) / p.soft);
      wsum += wc;
      r += p.color[0] * wc; g += p.color[1] * wc; b += p.color[2] * wc;
      ro += p.rough * wc; gl += p.glow * wc;
      surfW[p.surf] += wc;
      boneW[p.bone] += Math.exp(-(e - emin) / skinSoft);
    }
    if (wsum === 0) wsum = 1;
    // Ambient occlusion by marching along the normal.
    const nx_ = normals[v * 3], ny_ = normals[v * 3 + 1], nz_ = normals[v * 3 + 2];
    let occ = 0;
    for (const s of AO_STEPS) occ += Math.max(0, s - f(x + nx_ * s, y + ny_ * s, z + nz_ * s)) / s;
    const ao = Math.max(0, 1 - (occ / AO_STEPS.length) * 1.6);
    const shade = 1 - aoAmt + aoAmt * ao;
    colors[v * 3] = (r / wsum) * shade;
    colors[v * 3 + 1] = (g / wsum) * shade;
    colors[v * 3 + 2] = (b / wsum) * shade;
    rough[v] = ro / wsum;
    glow[v] = gl / wsum;
    for (let q = 0; q < 3; q++) {
      surfA[v * 3 + q] = surfW[q] / wsum;
      surfB[v * 3 + q] = surfW[q + 3] / wsum;
    }
    // Top four bones.
    let total = 0;
    for (let s = 0; s < 4; s++) {
      let best = -1, bw = 0;
      for (let bi = 0; bi < bones.length; bi++) if (boneW[bi] > bw) { bw = boneW[bi]; best = bi; }
      if (best < 0 || bw < 1e-4) break;
      skinIndex[v * 4 + s] = best;
      skinWeight[v * 4 + s] = bw;
      total += bw;
      boneW[best] = 0;
    }
    for (let s = 0; s < 4; s++) skinWeight[v * 4 + s] /= total || 1;
  }

  return { positions, normals, colors, rough, glow, surfA, surfB, skinIndex, skinWeight, index, bones, bounds: { min: bmin, max: bmax } };
}

function dist2(p: number[], a: number, b: number) {
  const dx = p[a * 3] - p[b * 3], dy = p[a * 3 + 1] - p[b * 3 + 1], dz = p[a * 3 + 2] - p[b * 3 + 2];
  return dx * dx + dy * dy + dz * dz;
}

export function signedVolume(pos: Float32Array, index: Uint32Array): number {
  let vol = 0;
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t] * 3, b = index[t + 1] * 3, c = index[t + 2] * 3;
    vol +=
      pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) -
      pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c]) +
      pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]);
  }
  return vol / 6;
}
