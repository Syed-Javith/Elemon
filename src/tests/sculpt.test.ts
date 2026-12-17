import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { SPECIES } from '../data/species';
import { generateSculpt, hasSculpt } from '../scene/sculpt/sculpts';
import { SCULPT_SPECS } from '../scene/sculpt/specs';
import { meshSculpt, SculptBuilder, signedVolume, type SculptMesh } from '../scene/sculpt/sdf';
import { buildEmberkit, EMBERKIT_CELL } from '../scene/sculpt/species/emberkit';

function edgeUse(index: Uint32Array) {
  const m = new Map<string, number>();
  for (let t = 0; t < index.length; t += 3)
    for (let e = 0; e < 3; e++) {
      const a = index[t + e], b = index[t + ((e + 1) % 3)];
      const key = `${a}>${b}`;
      m.set(key, (m.get(key) ?? 0) + 1);
    }
  return m;
}

/** Fraction of edges that are not shared by exactly two triangles with opposite directions. */
function badEdgeFraction(index: Uint32Array) {
  const m = edgeUse(index);
  let bad = 0, total = 0;
  for (const [k, n] of m) {
    const [a, b] = k.split('>');
    if (+a > +b && m.has(`${b}>${a}`)) continue; // counted from the other side
    total++;
    if (n !== 1 || m.get(`${b}>${a}`) !== 1) bad++;
  }
  return bad / total;
}
// Meshing is long and synchronous. Let the event loop run between steps so vitest's
// worker RPC replies are processed (otherwise: "Timeout calling onTaskUpdate" on slow machines).
const yieldLoop = () => new Promise<void>((r) => setTimeout(r, 0));
beforeEach(yieldLoop);
afterEach(yieldLoop);

const isClosedAndConsistent =(index: Uint32Array) => badEdgeFraction(index) === 0;

function faceNormalAgreement(mesh: SculptMesh) {
  const { positions: p, normals: n, index } = mesh;
  let agree = 0;
  const tris = index.length / 3;
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t] * 3, b = index[t + 1] * 3, c = index[t + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
    if (fx * n[a] + fy * n[a + 1] + fz * n[a + 2] > 0) agree++;
  }
  return agree / tris;
}

describe('SDF mesher', () => {
  it('meshes a sphere into a closed, outward-facing surface of the right size', () => {
    const b = new SculptBuilder(0.06).bone('root', null, [0, 0, 0]);
    b.sphere([0, 0, 0], 0.5, { bone: 'root', color: '#ff0000' });
    const mesh = meshSculpt(b.prims, b.bones, { cell: 0.05 });
    expect(isClosedAndConsistent(mesh.index)).toBe(true);
    expect(signedVolume(mesh.positions, mesh.index)).toBeCloseTo((4 / 3) * Math.PI * 0.125, 1);
    for (let v = 0; v < mesh.positions.length; v += 3) expect(Math.hypot(mesh.positions[v], mesh.positions[v + 1], mesh.positions[v + 2])).toBeCloseTo(0.5, 2);
    expect(faceNormalAgreement(mesh)).toBeGreaterThan(0.99);
  });

  it('blends two volumes into one continuous surface', () => {
    const b = new SculptBuilder(0.06).bone('a', null, [0, 0, 0]).bone('b', 'a', [0.5, 0, 0]);
    b.sphere([0, 0, 0], 0.3, { bone: 'a', color: '#ff0000' });
    b.sphere([0.5, 0, 0], 0.3, { bone: 'b', color: '#0000ff', k: 0.15 });
    const mesh = meshSculpt(b.prims, b.bones, { cell: 0.03 });
    expect(isClosedAndConsistent(mesh.index)).toBe(true);
    // Vertices near the middle are skinned to both bones and colour-blended.
    let mixed = 0;
    for (let v = 0; v < mesh.positions.length / 3; v++) {
      if (Math.abs(mesh.positions[v * 3] - 0.25) < 0.03 && mesh.skinWeight[v * 4 + 1] > 0.2) mixed++;
    }
    expect(mixed).toBeGreaterThan(5);
  });

  it('paints markings without changing the shape, and only on what came before', () => {
    const make = (painted: boolean) => {
      const b = new SculptBuilder(0.06).bone('root', null, [0, 0, 0]);
      b.sphere([0, 0, 0], 0.3, { bone: 'root', color: '#ff0000' });
      if (painted) b.paint([0, 0.3, 0], [0.15, 0.15, 0.15], '#0000ff');
      b.sphere([0, 0.42, 0], 0.15, { bone: 'root', color: '#00ff00' });
      return meshSculpt(b.prims, b.bones, { cell: 0.03, ao: 0 });
    };
    const plain = make(false), mesh = make(true);
    expect(Array.from(mesh.positions)).toEqual(Array.from(plain.positions));
    expect(Array.from(mesh.skinWeight)).toEqual(Array.from(plain.skinWeight));
    let blue = 0, topPainted = 0;
    for (let v = 0; v < mesh.positions.length; v += 3) {
      if (mesh.colors[v + 2] > 0.5) blue++;
      if (mesh.positions[v + 1] > 0.5 && mesh.colors[v + 2] > 0.05) topPainted++;
    }
    expect(blue).toBeGreaterThan(5);
    expect(topPainted).toBe(0);
  });
});

describe('Emberkit sculpt', () => {
  const t0 = performance.now();
  const b = buildEmberkit(EMBERKIT_CELL);
  const mesh = meshSculpt(b.prims, b.bones, { cell: EMBERKIT_CELL });
  const ms = performance.now() - t0;

  it('generates in reasonable time with a game-friendly budget', () => {
    console.log(`emberkit: ${b.prims.length} volumes, ${mesh.positions.length / 3} verts, ${mesh.index.length / 3} tris, ${ms.toFixed(0)} ms`);
    expect(mesh.index.length / 3).toBeGreaterThan(20000);
    expect(mesh.index.length / 3).toBeLessThan(250000);
    expect(ms).toBeLessThan(30000);
  });

  it('is one closed, consistently wound surface', () => {
    // Surface nets can pinch a handful of edges at sub-cell details (nostrils, mouth corners).
    expect(badEdgeFraction(mesh.index)).toBeLessThan(0.0005);
    expect(signedVolume(mesh.positions, mesh.index)).toBeGreaterThan(0);
    expect(faceNormalAgreement(mesh)).toBeGreaterThan(0.97);
  });

  it('has quadruped proportions: faces +Z, stands on the ground, longer than tall', () => {
    const { min, max } = mesh.bounds;
    expect(min[1]).toBeGreaterThan(-0.02);
    expect(min[1]).toBeLessThan(0.02);
    expect(max[2]).toBeGreaterThan(0.7); // nose forward
    expect(min[2]).toBeLessThan(-0.85); // tail behind
    expect(max[0] - min[0]).toBeLessThan(0.4); // narrow body
  });

  it('has valid, normalised skin weights and sane attributes', () => {
    const nb = mesh.bones.length;
    let bad = 0;
    for (let v = 0; v < mesh.positions.length / 3; v++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        if (mesh.skinIndex[v * 4 + k] >= nb) bad++;
        sum += mesh.skinWeight[v * 4 + k];
      }
      if (Math.abs(sum - 1) > 1e-4) bad++;
      for (let c = 0; c < 3; c++) if (!(mesh.colors[v * 3 + c] >= 0 && mesh.colors[v * 3 + c] <= 1)) bad++;
      if (!(mesh.rough[v] > 0 && mesh.rough[v] <= 1)) bad++;
      if (!(mesh.glow[v] >= 0 && mesh.glow[v] <= 1)) bad++;
    }
    expect(bad).toBe(0);
  });

  it('skins each region to the expected bone', () => {
    const boneAt = (x: number, y: number, z: number) => {
      let best = -1, bd = Infinity;
      for (let v = 0; v < mesh.positions.length / 3; v++) {
        const d = Math.hypot(mesh.positions[v * 3] - x, mesh.positions[v * 3 + 1] - y, mesh.positions[v * 3 + 2] - z);
        if (d < bd) { bd = d; best = v; }
      }
      return mesh.bones[mesh.skinIndex[best * 4]].name;
    };
    expect(boneAt(0, 0.7, 0.75)).toBe('head'); // nose
    expect(boneAt(0, 0.63, 0.62)).toBe('jaw'); // chin
    expect(boneAt(0, 1.2, -0.75)).toBe('tail4'); // tail tip
    expect(boneAt(0.087, 0.0, 0.3)).toBe('wrL'); // front left paw
    expect(boneAt(-0.098, 0.0, -0.15)).toBe('hoR'); // hind right paw
  });

  it('is deterministic', { timeout: 60000 }, () => {
    const again = meshSculpt(buildEmberkit(EMBERKIT_CELL).prims, b.bones, { cell: EMBERKIT_CELL });
    expect(again.positions.length).toBe(mesh.positions.length);
    expect(again.positions[123]).toBe(mesh.positions[123]);
  });
});

describe('every species has a sculpt', () => {
  it('covers the whole roster', () => {
    for (const id of Object.keys(SPECIES)) expect(hasSculpt(id), id).toBe(true);
  });
});

describe.each(Object.values(SCULPT_SPECS).map((s) => [s.id, s] as const))('%s sculpt', (id, spec) => {
  let mesh: SculptMesh;
  let ms = 0;
  beforeAll(async () => {
    await yieldLoop();
    const t0 = performance.now();
    mesh = generateSculpt(id);
    ms = performance.now() - t0;
    await yieldLoop();
  }, 60000);

  it('fits the triangle and time budget', () => {
    const tris = mesh.index.length / 3;
    expect(tris).toBeGreaterThan(15000);
    expect(tris).toBeLessThan(70000);
    expect(ms).toBeLessThan(30000);
  });

  it('is a closed, outward-facing surface', () => {
    expect(badEdgeFraction(mesh.index)).toBeLessThan(0.0005);
    expect(signedVolume(mesh.positions, mesh.index)).toBeGreaterThan(0);
    expect(faceNormalAgreement(mesh)).toBeGreaterThan(0.97);
  });

  it('stands on the ground (or floats, for hover species) and faces +Z', () => {
    const { min, max } = mesh.bounds;
    if (spec.plan !== 'ghost' && spec.plan !== 'bird') {
      expect(min[1]).toBeGreaterThan(-0.04);
      expect(min[1]).toBeLessThan(0.03);
    }
    const midZ = (min[2] + max[2]) / 2;
    for (const e of spec.eyes) expect(e.pos[2]).toBeGreaterThan(midZ);
    expect(spec.eyes).toHaveLength(2);
    expect(spec.eyes[0].pos[0]).toBeCloseTo(-spec.eyes[1].pos[0], 6); // symmetric
  });

  it('has every bone its rig, eyes and accessories need', () => {
    const names = new Set(mesh.bones.map((b) => b.name));
    for (const b of spec.requiredBones) expect(names.has(b), b).toBe(true);
    for (const e of spec.eyes) expect(names.has(e.bone), e.bone).toBe(true);
    for (const a of spec.accessories) expect(names.has(a.bone), a.bone).toBe(true);
  });

  it('has normalised skin weights and sane attributes', () => {
    const nb = mesh.bones.length;
    let bad = 0;
    for (let v = 0; v < mesh.positions.length / 3; v++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        if (mesh.skinIndex[v * 4 + k] >= nb) bad++;
        sum += mesh.skinWeight[v * 4 + k];
      }
      if (Math.abs(sum - 1) > 1e-4) bad++;
      if (!(mesh.rough[v] > 0 && mesh.rough[v] <= 1)) bad++;
      const s = mesh.surfA[v * 3] + mesh.surfA[v * 3 + 1] + mesh.surfA[v * 3 + 2] + mesh.surfB[v * 3] + mesh.surfB[v * 3 + 1] + mesh.surfB[v * 3 + 2];
      if (Math.abs(s - 1) > 1e-3) bad++;
    }
    expect(bad).toBe(0);
  });
});
