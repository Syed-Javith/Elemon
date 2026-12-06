// Verdant Meadow ground, water and vegetation. Everything repeated is instanced; grass and leaves sway with a
// small vertex-shader wind, and the water ripples in its fragment shader. No post-processing involved.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { fbm, groundFor, WATER_Y } from '../terrain';
import { scatterCached, type SmallInst } from '../scatter';
import { MEADOW } from '../meadow';
import type { V2 } from '../types';

const L = MEADOW;
const G = groundFor(L);

/** Shared shader clock for wind and water. */
export const uTime = { value: 0 };
export function ShaderClock() {
  useFrame((_, dt) => {
    uTime.value += Math.min(dt, 0.1);
  });
  return null;
}

// ------------------------------------------------------------------ terrain

const C = {
  grass: new THREE.Color('#6fb14a'),
  grassDry: new THREE.Color('#a8bf55'),
  grassDark: new THREE.Color('#4e8f3a'),
  forest: new THREE.Color('#3f7432'),
  path: new THREE.Color('#c9a874'),
  pathEdge: new THREE.Color('#a8a060'),
  sand: new THREE.Color('#d8c890'),
  mud: new THREE.Color('#7a6a48'),
  rock: new THREE.Color('#8a8a82'),
  snow: new THREE.Color('#e8eef0'),
};

function terrainGeometry(): THREE.BufferGeometry {
  const ext = L.size + 26;
  const seg = 230;
  const geo = new THREE.PlaneGeometry(ext * 2, ext * 2, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const halfW = L.river.width / 2;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = G.height(x, z);
    pos.setY(i, h);
    // base grass with large-scale variation
    const n = fbm(x * 0.03 + 3, z * 0.03 - 8, 3);
    c.copy(C.grass).lerp(C.grassDry, Math.max(0, n - 0.45) * 1.6);
    c.lerp(C.grassDark, Math.max(0, 0.42 - n) * 1.4);
    const f = G.forest(x, z);
    if (f > 0) c.lerp(C.forest, Math.min(1, f) * 0.8);
    // river banks: mud then sand
    const rd = Math.min(G.river(x, z) - halfW, L.ponds.reduce((m, p) => Math.min(m, Math.hypot(x - p.center[0], z - p.center[1]) - p.radius), Infinity));
    if (rd < 3.5) c.lerp(C.sand, 1 - Math.max(0, rd) / 3.5);
    if (rd < 0.5) c.lerp(C.mud, Math.min(1, (0.5 - rd) / 2));
    // worn paths
    const pd = G.path(x, z);
    if (pd < 1.2) {
      const k = 1 - Math.max(0, Math.min(1, (pd + 0.4) / 1.6));
      c.lerp(pd < 0 ? C.path : C.pathEdge, Math.min(1, k * 1.3) * (0.85 + 0.15 * fbm(x * 0.6, z * 0.6, 2)));
    }
    // mountains: rock, then snow caps
    if (h > 6) c.lerp(C.rock, Math.min(1, (h - 6) / 6));
    if (h > 21) c.lerp(C.snow, Math.min(1, (h - 21) / 4));
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

export function MeadowTerrain() {
  const geo = useMemo(terrainGeometry, []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }), []);
  useEffect(() => () => (geo.dispose(), mat.dispose()), [geo, mat]);
  return <mesh geometry={geo} material={mat} receiveShadow />;
}

// ------------------------------------------------------------------ water

function ribbon(points: V2[], width: number, y: number): THREE.BufferGeometry {
  // densify the polyline, then extrude sideways
  const pts: V2[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b] = [points[i], points[i + 1]];
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5);
    for (let k = 0; k < n; k++) pts.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  pts.push(points[points.length - 1]);
  const v: number[] = [], uv: number[] = [], idx: number[] = [];
  let along = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)];
    const dx = q[0] - o[0], dz = q[1] - o[1];
    const l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l, nz = dx / l;
    if (i > 0) along += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
    v.push(p[0] + nx * width / 2, y, p[1] + nz * width / 2, p[0] - nx * width / 2, y, p[1] - nz * width / 2);
    uv.push(0, along, 1, along);
    if (i > 0) {
      const b = i * 2;
      idx.push(b - 2, b - 1, b, b - 1, b + 1, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) {
    // make sure it faces up
    idx.reverse();
    g.setIndex(idx);
    g.computeVertexNormals();
  }
  return g;
}

function waterMaterial(flow: number) {
  const m = new THREE.MeshStandardMaterial({ color: '#3f9fd0', roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.82 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.uniforms.uFlow = { value: flow };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec2 vUv2;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvUv2 = uv;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uFlow;\nvarying vec3 vWPos;\nvarying vec2 vUv2;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float t = uTime;
        float w1 = sin(vWPos.x * 0.9 + t * 1.3) * sin(vWPos.z * 0.7 - t * 1.1);
        float w2 = sin((vWPos.x + vWPos.z) * 1.7 - t * 2.1 - vUv2.y * uFlow);
        float rip = w1 * 0.5 + w2 * 0.5;
        diffuseColor.rgb += vec3(0.05, 0.07, 0.08) * rip;
        float streak = smoothstep(0.82, 1.0, sin(vUv2.y * 1.3 - t * 2.4 * uFlow + sin(vUv2.x * 9.0) * 0.6));
        diffuseColor.rgb += vec3(0.22) * streak * uFlow * 0.5;
        float edge = uFlow > 0.0 ? min(vUv2.x, 1.0 - vUv2.x) : 1.0;
        diffuseColor.rgb = mix(vec3(0.92, 0.97, 1.0), diffuseColor.rgb, smoothstep(0.0, 0.08, edge));`,
      )
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        normal = normalize(normal + vec3(sin(vWPos.x * 2.1 + uTime * 2.0), 0.0, cos(vWPos.z * 1.9 - uTime * 1.7)) * 0.08);`);
  };
  return m;
}

export function MeadowWater() {
  const river = useMemo(() => ribbon(L.river.points, L.river.width + 2.6, WATER_Y), []);
  const riverMat = useMemo(() => waterMaterial(1), []);
  const pondMat = useMemo(() => waterMaterial(0), []);
  const pondGeo = useMemo(() => new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), []);
  useEffect(() => () => (river.dispose(), riverMat.dispose(), pondMat.dispose(), pondGeo.dispose()), [river, riverMat, pondMat, pondGeo]);
  return (
    <group>
      <mesh geometry={river} material={riverMat} receiveShadow />
      {L.ponds.map((p, i) => (
        <mesh key={i} geometry={pondGeo} material={pondMat} position={[p.center[0], WATER_Y + 0.01, p.center[1]]} scale={p.radius + 1.6} receiveShadow />
      ))}
      <Lilies />
    </group>
  );
}

function Lilies() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const items = useMemo(() => {
    const out: [number, number, number][] = [];
    for (const p of L.ponds)
      for (let i = 0; i < 14; i++) {
        const a = i * 2.4, r = p.radius * (0.35 + ((i * 37) % 10) / 16);
        out.push([p.center[0] + Math.cos(a) * r, p.center[1] + Math.sin(a) * r, a]);
      }
    return out;
  }, []);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    items.forEach(([x, z, a], i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a);
      m.compose(new THREE.Vector3(x, WATER_Y + 0.03, z), q, new THREE.Vector3(1, 1, 1).multiplyScalar(0.5 + (i % 3) * 0.15));
      ref.current!.setMatrixAt(i, m);
    });
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [items]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]}>
      <circleGeometry args={[0.6, 12, 0.4, Math.PI * 1.8]} />
      <meshStandardMaterial color="#4f9a3c" roughness={0.6} side={THREE.DoubleSide} />
    </instancedMesh>
  );
}

// ------------------------------------------------------------------ vegetation

/** Adds wind sway to a material; height = local y at which sway is full. */
function windy<M extends THREE.Material>(m: M, amount: number, height: number): M {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
          vec3 ip = vec3(0.0);
        #endif
        float bend = clamp(position.y / ${height.toFixed(2)}, 0.0, 1.0);
        bend *= bend;
        float gust = sin(uTime * 1.7 + ip.x * 0.31 + ip.z * 0.23) + 0.45 * sin(uTime * 3.1 + ip.x * 0.9);
        transformed.x += gust * ${amount.toFixed(3)} * bend;
        transformed.z += gust * ${(amount * 0.55).toFixed(3)} * bend;`,
      );
  };
  m.customProgramCacheKey = () => `windy-${amount}-${height}`;
  return m;
}

function tuftGeometry(blades: number, h: number, w: number): THREE.BufferGeometry {
  const v: number[] = [], col: number[] = [];
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI + 0.3;
    const lean = 0.12 + (i % 2) * 0.1;
    const cx = Math.cos(a), cz = Math.sin(a);
    const hh = h * (0.75 + ((i * 7) % 5) / 10);
    const ox = Math.cos(a + 1.57) * lean, oz = Math.sin(a + 1.57) * lean;
    v.push(-cx * w, 0, -cz * w, cx * w, 0, cz * w, ox, hh, oz);
    col.push(0.55, 0.55, 0.55, 0.55, 0.55, 0.55, 1.15, 1.15, 1.15);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  // point normals up so grass is lit like the ground under it
  const n = g.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return g;
}

type Inst = { x: number; y: number; z: number; s: number; rot: number; tint: number };

function useInstances(ref: React.RefObject<THREE.InstancedMesh | null>, items: Inst[], palette: THREE.Color[], yOff = 0, scale: [number, number, number] = [1, 1, 1], tilt = 0) {
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
    const c = new THREE.Color();
    items.forEach((it, i) => {
      e.set(tilt ? (it.tint - 0.5) * tilt : 0, it.rot, tilt ? (it.s % 0.1) * tilt * 4 : 0);
      q.setFromEuler(e);
      p.set(it.x, it.y + yOff * it.s, it.z);
      s.set(scale[0] * it.s, scale[1] * it.s, scale[2] * it.s);
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
      const k = it.tint * (palette.length - 1);
      const a = Math.floor(k);
      c.copy(palette[a]).lerp(palette[Math.min(a + 1, palette.length - 1)], k - a);
      mesh.setColorAt(i, c);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [ref, items, palette, yOff, scale, tilt]);
}

const PAL = {
  leaf: ['#3f8f3a', '#58a83e', '#76b840', '#4a9a52'].map((c) => new THREE.Color(c)),
  pine: ['#2f6a3c', '#3a7a42', '#2a5e44'].map((c) => new THREE.Color(c)),
  trunk: ['#6a4a30', '#7a5636'].map((c) => new THREE.Color(c)),
  rock: ['#8e8e88', '#a09a90', '#7a7c80', '#9a9488'].map((c) => new THREE.Color(c)),
  bush: ['#3e8a36', '#4f9e3a', '#5aa648'].map((c) => new THREE.Color(c)),
  flower: ['#ffffff', '#ffd23a', '#ff7aa8', '#b88aff', '#ff6a4a', '#7ac8ff'].map((c) => new THREE.Color(c)),
  grass: ['#5fa642', '#74b84a', '#8cc252', '#6aae3e'].map((c) => new THREE.Color(c)),
  tall: ['#4f9a3a', '#5ea846', '#79b04a'].map((c) => new THREE.Color(c)),
};

function Trees() {
  const sc = scatterCached(L);
  const round = useMemo(() => sc.trees.filter((t) => t.kind === 'round'), [sc]);
  const pine = useMemo(() => sc.trees.filter((t) => t.kind === 'pine'), [sc]);
  const trunkR = useRef<THREE.InstancedMesh>(null), crownR = useRef<THREE.InstancedMesh>(null), crownR2 = useRef<THREE.InstancedMesh>(null);
  const trunkP = useRef<THREE.InstancedMesh>(null), coneP = useRef<THREE.InstancedMesh>(null), coneP2 = useRef<THREE.InstancedMesh>(null);
  useInstances(trunkR, round, PAL.trunk);
  useInstances(crownR, round, PAL.leaf, 3.3);
  useInstances(crownR2, round, PAL.leaf, 4.2, [0.7, 0.7, 0.7]);
  useInstances(trunkP, pine, PAL.trunk);
  useInstances(coneP, pine, PAL.pine, 2.6);
  useInstances(coneP2, pine, PAL.pine, 4.3, [0.72, 0.8, 0.72]);
  const geo = useMemo(
    () => ({
      trunk: new THREE.CylinderGeometry(0.2, 0.32, 3, 7).translate(0, 1.5, 0),
      crown: new THREE.IcosahedronGeometry(1.75, 1),
      pTrunk: new THREE.CylinderGeometry(0.16, 0.26, 2, 6).translate(0, 1, 0),
      cone: new THREE.ConeGeometry(1.7, 3.2, 8).translate(0, 0, 0),
    }),
    [],
  );
  const mats = useMemo(
    () => ({
      trunk: new THREE.MeshStandardMaterial({ roughness: 0.9 }),
      leaf: windy(new THREE.MeshStandardMaterial({ roughness: 0.8, flatShading: true }), 0.12, 2),
      pine: windy(new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true }), 0.08, 2),
    }),
    [],
  );
  useEffect(() => () => {
    Object.values(geo).forEach((g) => g.dispose());
    Object.values(mats).forEach((m) => m.dispose());
  }, [geo, mats]);
  return (
    <group>
      <instancedMesh ref={trunkR} args={[geo.trunk, mats.trunk, round.length]} castShadow receiveShadow />
      <instancedMesh ref={crownR} args={[geo.crown, mats.leaf, round.length]} castShadow receiveShadow />
      <instancedMesh ref={crownR2} args={[geo.crown, mats.leaf, round.length]} castShadow />
      <instancedMesh ref={trunkP} args={[geo.pTrunk, mats.trunk, pine.length]} castShadow />
      <instancedMesh ref={coneP} args={[geo.cone, mats.pine, pine.length]} castShadow receiveShadow />
      <instancedMesh ref={coneP2} args={[geo.cone, mats.pine, pine.length]} castShadow />
    </group>
  );
}

function Rocks() {
  const sc = scatterCached(L);
  const ref = useRef<THREE.InstancedMesh>(null);
  useInstances(ref, sc.rocks, PAL.rock, 0.15, [1.1, 0.7, 0.95], 0.5);
  const geo = useMemo(() => new THREE.DodecahedronGeometry(0.8, 0), []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.92, flatShading: true }), []);
  useEffect(() => () => (geo.dispose(), mat.dispose()), [geo, mat]);
  return <instancedMesh ref={ref} args={[geo, mat, sc.rocks.length]} castShadow receiveShadow />;
}

function Bushes() {
  const sc = scatterCached(L);
  const ref = useRef<THREE.InstancedMesh>(null);
  useInstances(ref, sc.bushes, PAL.bush, 0.45, [1.2, 0.85, 1.1]);
  const geo = useMemo(() => new THREE.IcosahedronGeometry(0.8, 1), []);
  const mat = useMemo(() => windy(new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true }), 0.05, 0.8), []);
  useEffect(() => () => (geo.dispose(), mat.dispose()), [geo, mat]);
  return <instancedMesh ref={ref} args={[geo, mat, sc.bushes.length]} castShadow receiveShadow />;
}

function Flowers() {
  const sc = scatterCached(L);
  const heads = useRef<THREE.InstancedMesh>(null);
  useInstances(heads, sc.flowers, PAL.flower, 0.32);
  const geo = useMemo(() => new THREE.IcosahedronGeometry(0.09, 0).scale(1, 0.6, 1), []);
  const mat = useMemo(() => windy(new THREE.MeshStandardMaterial({ roughness: 0.6, emissive: '#222', flatShading: true }), 0.05, 0.1), []);
  useEffect(() => () => (geo.dispose(), mat.dispose()), [geo, mat]);
  return <instancedMesh ref={heads} args={[geo, mat, sc.flowers.length]} />;
}

function GrassField({ items, tall }: { items: SmallInst[]; tall: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useInstances(ref, items, tall ? PAL.tall : PAL.grass);
  const geo = useMemo(() => (tall ? tuftGeometry(7, 0.95, 0.09) : tuftGeometry(5, 0.42, 0.07)), [tall]);
  const mat = useMemo(
    () => windy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), tall ? 0.22 : 0.09, tall ? 0.95 : 0.4),
    [tall],
  );
  useEffect(() => () => (geo.dispose(), mat.dispose()), [geo, mat]);
  return <instancedMesh ref={ref} args={[geo, mat, items.length]} receiveShadow />;
}

export function Vegetation() {
  const sc = scatterCached(L);
  return (
    <group>
      <Trees />
      <Rocks />
      <Bushes />
      <Flowers />
      <GrassField items={sc.grass} tall={false} />
      <GrassField items={sc.tallGrass} tall />
    </group>
  );
}

// ------------------------------------------------------------------ ambient particles

export function Pollen() {
  const ref = useRef<THREE.Points>(null);
  const N = 260;
  const geo = useMemo(() => {
    const p = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      p[i * 3] = (Math.random() - 0.5) * 60;
      p[i * 3 + 1] = Math.random() * 6 + 0.3;
      p[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(({ camera }, dt) => {
    const pts = ref.current;
    if (!pts) return;
    const a = geo.attributes.position as THREE.BufferAttribute;
    const t = uTime.value;
    for (let i = 0; i < N; i++) {
      let x = a.getX(i) + Math.sin(t * 0.4 + i) * dt * 0.3 + dt * 0.25;
      let z = a.getZ(i) + Math.cos(t * 0.3 + i * 1.3) * dt * 0.3;
      let y = a.getY(i) + Math.sin(t * 0.8 + i * 0.7) * dt * 0.12;
      // keep particles in a box around the camera
      const dx = x - camera.position.x, dz = z - camera.position.z;
      if (dx > 30) x -= 60;
      if (dx < -30) x += 60;
      if (dz > 30) z -= 60;
      if (dz < -30) z += 60;
      if (y < 0.2) y = 6;
      a.setXYZ(i, x, y, z);
    }
    a.needsUpdate = true;
    if (pts.position.y !== 0) pts.position.y = 0;
  });
  return (
    <points ref={ref} geometry={geo} frustumCulled={false}>
      <pointsMaterial color="#fff6c8" size={0.09} transparent opacity={0.8} depthWrite={false} sizeAttenuation />
    </points>
  );
}
