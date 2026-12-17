// Christmas and New Year set dressing: falling snow, string lights, wreaths, the village tree, snowmen and presents.
// Repeated pieces are instanced and the bulbs are unlit bright colours picked up by the existing bloom pass,
// so nothing here adds lights or shadow maps.
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Fireworks } from '../scene/Fireworks';
import { groundFor } from '../world/terrain';
import type { BuildingDef } from '../world/types';
import { useRegion } from '../world/scene/regionContext';
import { useGifts } from './gifts';
import { DUSK, GIFTS, season, SNOWMEN, TREE_POS, type GiftDef } from './index';
import { snowCapped } from './snow';

type P3 = [number, number, number];
const BULBS = ['#ff3b3b', '#ffc43a', '#3fe07a', '#4a9bff', '#ff6ad0'];
const WARM = ['#ffd27a', '#ffe6b0', '#ffc060'];

const mats = new Map<string, THREE.MeshStandardMaterial>();
function std(color: string, roughness = 0.8, extra: THREE.MeshStandardMaterialParameters = {}) {
  const k = `${color}|${roughness}|${JSON.stringify(extra)}`;
  let m = mats.get(k);
  if (!m) mats.set(k, (m = new THREE.MeshStandardMaterial({ color, roughness, ...extra })));
  return m;
}

// ------------------------------------------------------------------ falling snow

const snowVert = /* glsl */ `
  attribute vec3 aRnd;
  uniform float uT;
  uniform float uScale;
  uniform vec3 uBox;
  varying float vA;
  void main() {
    float speed = 0.9 + aRnd.x * 0.9;
    vec3 p = position * uBox;
    p.y -= uT * speed;
    p.x += uT * 0.45 + sin(uT * (0.5 + aRnd.y) + aRnd.z * 6.28) * 0.5;
    p.z += cos(uT * (0.4 + aRnd.z) + aRnd.y * 6.28) * 0.4;
    // wrap the box around the camera
    p = mod(p - cameraPosition, uBox) - uBox * 0.5 + cameraPosition;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = min(14.0, (0.035 + aRnd.y * 0.05) * uScale / max(0.5, -mv.z));
    vA = smoothstep(0.6, 2.5, -mv.z) * (1.0 - smoothstep(uBox.x * 0.35, uBox.x * 0.5, -mv.z));
  }
`;
const snowFrag = /* glsl */ `
  varying float vA;
  void main() {
    float a = smoothstep(0.5, 0.12, length(gl_PointCoord - 0.5)) * vA * 0.9;
    if (a < 0.01) discard;
    gl_FragColor = vec4(0.97, 0.985, 1.0, a);
  }
`;

/** Soft flakes in a box that follows the camera. Moves entirely on the GPU. */
export function Snowfall({ count = 2600 }: { count?: number }) {
  const geo = useMemo(() => {
    const p = new Float32Array(count * 3), r = new Float32Array(count * 3);
    for (let i = 0; i < count * 3; i++) {
      p[i] = Math.random();
      r[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('aRnd', new THREE.BufferAttribute(r, 3));
    return g;
  }, [count]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: snowVert, fragmentShader: snowFrag, transparent: true, depthWrite: false,
        uniforms: { uT: { value: 0 }, uScale: { value: 800 }, uBox: { value: new THREE.Vector3(44, 18, 44) } },
      }),
    [],
  );
  useEffect(() => () => (geo.dispose(), mat.dispose()), [geo, mat]);
  useFrame(({ size, camera, viewport }, dt) => {
    mat.uniforms.uT.value += Math.min(dt, 0.1);
    mat.uniforms.uScale.value = (size.height * viewport.dpr) / (2 * Math.tan((((camera as THREE.PerspectiveCamera).fov ?? 45) * Math.PI) / 360));
  });
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

// ------------------------------------------------------------------ New Year evening

/** The normal sky, or a starry dusk on the New Year evenings so lights and fireworks stand out. */
export function SeasonSky({ children }: { children: ReactNode }) {
  return season === 'newyear' ? <DuskSky /> : children;
}

function DuskSky() {
  const ref = useRef<THREE.Mesh>(null);
  const uniforms = useMemo(() => ({ uHorizon: { value: new THREE.Color(DUSK) } }), []);
  useFrame(({ camera }) => void ref.current?.position.copy(camera.position));
  return (
    <mesh ref={ref} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[440, 40, 24]} />
      <shaderMaterial
        side={THREE.BackSide}
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={/* glsl */ `varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`}
        fragmentShader={/* glsl */ `
          varying vec3 vD;
          uniform vec3 uHorizon;
          float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
          void main() {
            vec3 d = normalize(vD);
            float y = max(d.y, 0.0);
            vec3 c = mix(uHorizon, vec3(0.06, 0.065, 0.2), smoothstep(0.0, 0.42, y));
            c = mix(c, vec3(0.02, 0.025, 0.1), smoothstep(0.35, 0.9, y));
            c += vec3(0.5, 0.2, 0.08) * exp(-y * 11.0) * smoothstep(-0.2, 1.0, dot(d, normalize(vec3(0.6, 0.0, 0.42))));
            vec3 g = d * 95.0;
            vec3 cell = floor(g);
            float s = step(0.988, h3(cell)) * smoothstep(0.42, 0.05, length(fract(g) - 0.5));
            c += s * smoothstep(0.08, 0.35, y) * 0.9;
            gl_FragColor = vec4(c, 1.0);
          }`}
      />
    </mesh>
  );
}

/** Fireworks over the far side of the stadium, whichever way the title camera has drifted. */
function TitleFireworks() {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ camera }) => {
    if (ref.current) ref.current.rotation.y = Math.atan2(camera.position.x, camera.position.z);
  });
  return (
    <group ref={ref}>
      <group position={[0, -3.5, -22]} scale={[1.5, 1, 1]}>
        <Fireworks spark={1.9} />
      </group>
    </group>
  );
}

// ------------------------------------------------------------------ string lights

/** Points along a hanging wire from a to b. */
function hang(a: P3, b: P3, sag: number, step = 0.5): P3[] {
  const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / step));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  });
}

/** Unlit bulb glass. Bulbs right in front of the camera shrink away instead of blocking the view. */
function bulbMaterial() {
  const m = new THREE.MeshBasicMaterial({ toneMapped: false });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        transformed *= smoothstep(0.8, 6.0, distance(cameraPosition, (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz));
      #endif`,
    );
  };
  return m;
}

/** Twinkling bulbs at every wire point, with the wires between them. */
function Lights({ wires, colors = BULBS, r = 0.07, wire = true }: { wires: P3[][]; colors?: string[]; r?: number; wire?: boolean }) {
  const PHASES = 3;
  const { groups, line } = useMemo(() => {
    const groups: { p: P3; c: string }[][] = Array.from({ length: PHASES }, () => []);
    const seg: number[] = [];
    let k = 0;
    for (const w of wires)
      w.forEach((p, i) => {
        groups[k % PHASES].push({ p, c: colors[k % colors.length] });
        k++;
        if (i) seg.push(...w[i - 1], ...p);
      });
    const line = new THREE.BufferGeometry();
    line.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3));
    return { groups, line };
  }, [wires, colors]);
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const geo = useMemo(() => new THREE.SphereGeometry(r, 8, 6).scale(1, 1.25, 1), [r]);
  const lit = useMemo(() => Array.from({ length: PHASES }, bulbMaterial), []);
  const wireMat = useMemo(() => new THREE.LineBasicMaterial({ color: '#23402e' }), []);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4(), c = new THREE.Color();
    groups.forEach((g, gi) => {
      const mesh = refs.current[gi];
      if (!mesh) return;
      g.forEach((b, i) => {
        mesh.setMatrixAt(i, m.makeTranslation(b.p[0], b.p[1] - r, b.p[2]));
        mesh.setColorAt(i, c.set(b.c));
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    });
  }, [groups, r]);
  useEffect(() => () => (geo.dispose(), line.dispose(), wireMat.dispose(), lit.forEach((m) => m.dispose())), [geo, line, wireMat, lit]);
  useFrame(({ clock }) => {
    lit.forEach((m, i) => m.color.setScalar(1.25 + 0.55 * Math.sin(clock.elapsedTime * 1.8 + (i * Math.PI * 2) / PHASES)));
  });
  return (
    <group>
      {wire && <lineSegments geometry={line} material={wireMat} />}
      {groups.map((g, i) => (
        <instancedMesh key={i} ref={(m) => void (refs.current[i] = m)} args={[geo, lit[i], g.length]} />
      ))}
    </group>
  );
}

// ------------------------------------------------------------------ pieces

/** A cone tier with a drooping zigzag hem, so the tree reads as boughs rather than a traffic cone. */
function boughGeometry(r: number, h: number, points: number) {
  const seg = points * 2;
  const v: number[] = [0, h, 0], idx: number[] = [];
  for (let ring = 0; ring < 3; ring++) {
    const t = (ring + 1) / 3;
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2, out = i % 2 === 0;
      const rr = r * Math.pow(t, 1.15) * (out ? 1 : 1 - 0.24 * t);
      v.push(Math.cos(a) * rr, h * (1 - t) - (out ? 0.1 * h * t : 0), Math.sin(a) * rr);
    }
  }
  for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg;
    idx.push(0, 1 + j, 1 + i);
    for (let ring = 0; ring < 2; ring++) {
      const a = 1 + ring * seg + i, b = 1 + ring * seg + j, c = a + seg, d = b + seg;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function starGeometry(r: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? r * 0.44 : r;
    if (i) s.lineTo(Math.cos(a) * k, Math.sin(a) * k);
    else s.moveTo(Math.cos(a) * k, Math.sin(a) * k);
  }
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: r * 0.25, bevelEnabled: true, bevelSize: r * 0.08, bevelThickness: r * 0.12, bevelSegments: 1 }).translate(0, 0, -r * 0.125);
}

const TIERS = [
  { y: 0.9, r: 2.1, h: 2.3, n: 13 },
  { y: 2.2, r: 1.72, h: 2.1, n: 12 },
  { y: 3.4, r: 1.32, h: 1.9, n: 11 },
  { y: 4.5, r: 0.92, h: 1.7, n: 9 },
];

/** A decorated tree about 6.5 m tall at scale 1. `snow` dusts its boughs (outdoors). */
function ChristmasTree({ scale = 1, snow = true, trunk = true }: { scale?: number; snow?: boolean; trunk?: boolean }) {
  const star = useRef<THREE.Mesh>(null);
  const geo = useMemo(() => TIERS.map((t) => boughGeometry(t.r, t.h, t.n)), []);
  const starGeo = useMemo(() => starGeometry(0.42), []);
  const needles = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: '#1c6b3e', roughness: 0.85, flatShading: true, side: THREE.DoubleSide });
    return snow ? snowCapped(m, 0.6) : m;
  }, [snow]);
  const gold = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffd24a', emissive: '#ffb82a', emissiveIntensity: 1.5, roughness: 0.35 }), []);
  useEffect(() => () => (geo.forEach((g) => g.dispose()), starGeo.dispose(), needles.dispose(), gold.dispose()), [geo, starGeo, needles, gold]);
  const { wires, balls } = useMemo(() => {
    // the garland spirals down the tree's outer cone; the ornaments hang from the hems
    const R = (y: number) => 2.12 * (1 - (y - 0.7) / 5.6) + 0.04;
    const w: P3[] = [];
    for (let i = 0; i <= 130; i++) {
      const t = i / 130, y = 5.9 - t * 5, a = Math.pow(t, 0.75) * Math.PI * 2 * 6;
      w.push([Math.cos(a) * R(y), y, Math.sin(a) * R(y)]);
    }
    const balls: { p: P3; c: string }[] = [];
    const C = ['#d8283a', '#f0c040', '#3a78e0', '#e8eef8', '#b83ac0'];
    TIERS.forEach((t, ti) => {
      for (let i = 0; i < t.n; i += 2) {
        const a = (i / t.n) * Math.PI * 2;
        balls.push({ p: [Math.cos(a) * t.r * 0.97, t.y - 0.1 * t.h - 0.12, Math.sin(a) * t.r * 0.97], c: C[(i / 2 + ti * 2) % C.length] });
      }
    });
    return { wires: [w], balls };
  }, []);
  useFrame(({ clock }) => {
    if (star.current) star.current.rotation.y = clock.elapsedTime * 0.5;
  });
  return (
    <group scale={scale}>
      {trunk && (
        <mesh position={[0, 0.5, 0]} material={std('#5e3f28', 0.95)} castShadow>
          <cylinderGeometry args={[0.26, 0.34, 1.2, 10]} />
        </mesh>
      )}
      {TIERS.map((t, i) => (
        <mesh key={i} geometry={geo[i]} material={needles} position={[0, t.y, 0]} rotation-y={i * 0.7} castShadow receiveShadow />
      ))}
      {balls.map((b, i) => (
        <mesh key={i} position={b.p} material={std(b.c, 0.22, { metalness: 0.45 })} castShadow>
          <sphereGeometry args={[0.13, 14, 10]} />
        </mesh>
      ))}
      <Lights wires={wires} r={0.055} />
      <mesh ref={star} geometry={starGeo} material={gold} position={[0, 6.5, 0]} />
    </group>
  );
}

function Bow({ color, s = 1 }: { color: string; s?: number }) {
  const m = std(color, 0.5);
  return (
    <group scale={s}>
      {[-1, 1].map((k) => (
        <group key={k}>
          <mesh position={[k * 0.11, 0.05, 0]} rotation={[0, 0, k * 0.5]} scale={[1, 0.62, 0.6]} material={m} castShadow>
            <torusGeometry args={[0.09, 0.035, 8, 16]} />
          </mesh>
          <mesh position={[k * 0.07, -0.1, 0.01]} rotation={[0, 0, k * 0.4]} material={m}>
            <boxGeometry args={[0.055, 0.2, 0.02]} />
          </mesh>
        </group>
      ))}
      <mesh material={m}>
        <sphereGeometry args={[0.05, 10, 8]} />
      </mesh>
    </group>
  );
}

const wreathGeo = new THREE.TorusGeometry(0.34, 0.11, 7, 22);
function Wreath() {
  return (
    <group>
      <mesh geometry={wreathGeo} material={std('#23703f', 0.9, { flatShading: true })} castShadow />
      {Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2 + 0.2;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0.1]} material={std('#d8283a', 0.35)}>
            <sphereGeometry args={[0.04, 8, 6]} />
          </mesh>
        );
      })}
      <group position={[0, -0.34, 0.13]}>
        <Bow color="#d02a3a" s={1.15} />
      </group>
    </group>
  );
}

function Snowman({ scarf }: { scarf: string }) {
  const snow = std('#dfe8f3', 0.95), coal = std('#22242a', 0.7), twig = std('#5a3e28', 0.9);
  return (
    <group>
      {([[0.42, 0.55], [1.12, 0.4], [1.66, 0.28]] as const).map(([y, r]) => (
        <mesh key={y} position={[0, y, 0]} material={snow} castShadow receiveShadow>
          <sphereGeometry args={[r, 22, 16]} />
        </mesh>
      ))}
      {[-0.1, 0.1].map((x) => (
        <mesh key={x} position={[x, 1.74, 0.245]} material={coal}>
          <sphereGeometry args={[0.034, 8, 6]} />
        </mesh>
      ))}
      <mesh position={[0, 1.66, 0.38]} rotation-x={Math.PI / 2} material={std('#f0822a', 0.7)} castShadow>
        <coneGeometry args={[0.05, 0.28, 10]} />
      </mesh>
      {[-2, -1, 0, 1, 2].map((i) => (
        <mesh key={i} position={[i * 0.05, 1.555 + Math.abs(i) * 0.012, 0.252 - Math.abs(i) * 0.012]} material={coal}>
          <sphereGeometry args={[0.018, 6, 5]} />
        </mesh>
      ))}
      {[1.3, 1.14, 0.98].map((y) => (
        <mesh key={y} position={[0, y, y === 1.3 ? 0.36 : 0.395]} material={coal}>
          <sphereGeometry args={[0.036, 8, 6]} />
        </mesh>
      ))}
      {/* scarf */}
      <mesh position={[0, 1.43, 0]} rotation-x={Math.PI / 2} material={std(scarf, 0.9)} castShadow>
        <torusGeometry args={[0.26, 0.07, 8, 22]} />
      </mesh>
      <mesh position={[0.15, 1.2, 0.36]} rotation={[0.12, 0, 0.12]} material={std(scarf, 0.9)} castShadow>
        <boxGeometry args={[0.13, 0.42, 0.04]} />
      </mesh>
      {/* stick arms */}
      {[-1, 1].map((k) => (
        <group key={k} position={[k * 0.36, 1.2, 0]} rotation-z={k * -1.0}>
          <mesh position={[0, 0.32, 0]} material={twig} castShadow>
            <cylinderGeometry args={[0.018, 0.028, 0.68, 6]} />
          </mesh>
          <mesh position={[k * 0.06, 0.54, 0]} rotation-z={k * -0.7} material={twig}>
            <cylinderGeometry args={[0.012, 0.016, 0.2, 5]} />
          </mesh>
        </group>
      ))}
      {/* top hat */}
      <group position={[0, 1.89, -0.02]} rotation-x={-0.12}>
        <mesh material={coal} castShadow>
          <cylinderGeometry args={[0.31, 0.31, 0.035, 22]} />
        </mesh>
        <mesh position={[0, 0.17, 0]} material={coal} castShadow>
          <cylinderGeometry args={[0.2, 0.185, 0.32, 20]} />
        </mesh>
        <mesh position={[0, 0.06, 0]} material={std(scarf, 0.8)}>
          <cylinderGeometry args={[0.195, 0.193, 0.075, 20]} />
        </mesh>
      </group>
    </group>
  );
}

function GiftBox({ box, ribbon, s = 1 }: { box: string; ribbon: string; s?: number }) {
  return (
    <group scale={s}>
      <mesh position={[0, 0.25, 0]} material={std(box, 0.55)} castShadow receiveShadow>
        <boxGeometry args={[0.6, 0.5, 0.6]} />
      </mesh>
      <mesh position={[0, 0.25, 0]} material={std(ribbon, 0.45)}>
        <boxGeometry args={[0.12, 0.505, 0.612]} />
      </mesh>
      <mesh position={[0, 0.25, 0]} material={std(ribbon, 0.45)}>
        <boxGeometry args={[0.612, 0.505, 0.12]} />
      </mesh>
    </group>
  );
}
function GiftLid({ box, ribbon }: { box: string; ribbon: string }) {
  return (
    <group>
      <mesh material={std(box, 0.5)} castShadow>
        <boxGeometry args={[0.67, 0.13, 0.67]} />
      </mesh>
      <mesh material={std(ribbon, 0.45)}>
        <boxGeometry args={[0.12, 0.137, 0.68]} />
      </mesh>
      <mesh material={std(ribbon, 0.45)}>
        <boxGeometry args={[0.68, 0.137, 0.12]} />
      </mesh>
      <group position={[0, 0.17, 0]}>
        <Bow color={ribbon} s={1.3} />
      </group>
    </group>
  );
}

const CONFETTI = 46;
/** A present the player can open: the lid flips off and confetti bursts out. Open ones stay open. */
function Present({ g, y }: { g: GiftDef; y: number }) {
  const opened = useGifts((s) => s.opened.includes(g.id));
  const t = useRef(opened ? 99 : 0);
  const lid = useRef<THREE.Group>(null), marker = useRef<THREE.Group>(null);
  const conf = useRef<THREE.InstancedMesh>(null);
  const starGeo = useMemo(() => starGeometry(0.15), []);
  useEffect(() => () => starGeo.dispose(), [starGeo]);
  const bits = useMemo(
    () => Array.from({ length: CONFETTI }, () => ({ a: Math.random() * Math.PI * 2, v: 0.7 + Math.random() * 1.6, up: 3.2 + Math.random() * 2.4, spin: 4 + Math.random() * 9 })),
    [],
  );
  useLayoutEffect(() => {
    const c = new THREE.Color();
    bits.forEach((_, i) => conf.current!.setColorAt(i, c.set(BULBS[i % BULBS.length])));
    conf.current!.instanceColor!.needsUpdate = true;
  }, [bits]);
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), s: new THREE.Vector3() }), []);
  useFrame(({ clock }, dt) => {
    if (opened) t.current += Math.min(dt, 0.1);
    const k = Math.min(1, t.current / 0.55);
    if (lid.current) {
      // arcs up and lands leaning against the box
      lid.current.position.set(k * 0.5, 0.56 + Math.sin(k * Math.PI) * 0.75 - k * 0.28, 0);
      lid.current.rotation.z = -k * 1.25;
    }
    if (marker.current) {
      marker.current.visible = !opened;
      marker.current.position.y = 1.35 + Math.sin(clock.elapsedTime * 2.2 + g.pos[0]) * 0.1;
      marker.current.rotation.y = clock.elapsedTime * 1.4;
    }
    const c = conf.current;
    if (!c) return;
    const show = opened && t.current < 2.4;
    c.visible = show;
    if (!show) return;
    bits.forEach((b, i) => {
      const T = t.current;
      const fall = b.up * T - 3.4 * T * T;
      tmp.p.set(Math.cos(b.a) * b.v * T, Math.max(0.03, 0.5 + fall), Math.sin(b.a) * b.v * T);
      tmp.q.setFromEuler(tmp.e.set(T * b.spin, b.a, T * b.spin * 0.7));
      tmp.s.setScalar(Math.min(1, (2.4 - T) * 2.5));
      c.setMatrixAt(i, tmp.m.compose(tmp.p, tmp.q, tmp.s));
    });
    c.instanceMatrix.needsUpdate = true;
  });
  return (
    <group position={[g.pos[0], y, g.pos[1]]}>
      <group rotation-y={g.pos[0] * 1.3} scale={1.15}>
        <GiftBox box={g.box} ribbon={g.ribbon} />
        <mesh position={[0, 0.503, 0]} rotation-x={-Math.PI / 2} material={std('#2a1a1c', 0.95)}>
          <planeGeometry args={[0.5, 0.5]} />
        </mesh>
        <group ref={lid}>
          <GiftLid box={g.box} ribbon={g.ribbon} />
        </group>
      </group>
      <group ref={marker}>
        <mesh geometry={starGeo} material={std('#ffd24a', 0.35, { emissive: '#ffb82a', emissiveIntensity: 1.2 })} />
      </group>
      <instancedMesh ref={conf} args={[undefined, undefined, CONFETTI]} frustumCulled={false} visible={false}>
        <planeGeometry args={[0.09, 0.06]} />
        <meshBasicMaterial side={THREE.DoubleSide} />
      </instancedMesh>
    </group>
  );
}

let stripes: THREE.MeshStandardMaterial | null = null;
/** Red and white barber-pole stripes. */
function candyMaterial() {
  if (stripes) return stripes;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f4f6fa';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#cc2233';
  for (const o of [-64, 0, 64]) {
    g.beginPath();
    g.moveTo(0, o + 64);
    g.lineTo(64, o);
    g.lineTo(64, o + 32);
    g.lineTo(0, o + 96);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 5);
  t.colorSpace = THREE.SRGBColorSpace;
  return (stripes = new THREE.MeshStandardMaterial({ map: t, roughness: 0.45 }));
}

// ------------------------------------------------------------------ village

/** Lights along a building's front roof edge, in its local space (front = +z). */
function eaves(b: BuildingDef): P3[][] {
  const [w, h, d] = b.size;
  if (b.kind === 'training') {
    const y = h + 0.32, x = w / 2 + 0.45, z = d / 2 + 0.45;
    const n = 6;
    return Array.from({ length: n }, (_, i) => hang([-x + (i * 2 * x) / n, y, z], [-x + ((i + 1) * 2 * x) / n, y, z], 0.22, 0.38));
  }
  const rise = w * 0.38, z = d / 2 + 0.5, x = w / 2 + 0.25, y = h + 0.22;
  return [hang([-x, y, z], [0, h + 0.3 + rise, z], 0.08, 0.38), hang([0, h + 0.3 + rise, z], [x, y, z], 0.08, 0.38)];
}

function VillageDecorations() {
  const L = useRegion();
  const G = groundFor(L);
  const lamps = useMemo(() => L.props.filter((p) => p.kind === 'lamp'), [L]);
  const { street, roofs } = useMemo(() => {
    const top = (p: (typeof lamps)[number]): P3 => [p.pos[0], G.height(p.pos[0], p.pos[1]) + 3, p.pos[1]];
    const left = lamps.filter((p) => p.pos[0] < 0), right = lamps.filter((p) => p.pos[0] >= 0);
    const street: P3[][] = [];
    for (const side of [left, right]) for (let i = 1; i < side.length; i++) street.push(hang(top(side[i - 1]), top(side[i]), 0.55, 0.6));
    // across the street only at both ends, so the wires stay out of the camera's way in the square
    for (const i of [0, left.length - 1]) if (left[i] && right[i]) street.push(hang(top(left[i]), top(right[i]), 0.3, 0.55));
    const roofs: P3[][] = [];
    for (const b of L.buildings) {
      const s = Math.sin(b.rot), c = Math.cos(b.rot), y = G.height(b.pos[0], b.pos[1]) - 0.15;
      for (const w of eaves(b)) roofs.push(w.map(([x, py, z]): P3 => [b.pos[0] + x * c + z * s, y + py, b.pos[1] - x * s + z * c]));
    }
    return { street, roofs };
  }, [L, G, lamps]);
  const at = (p: readonly [number, number]): P3 => [p[0], G.height(p[0], p[1]), p[1]];
  return (
    <group>
      <Lights wires={street} r={0.06} />
      <Lights wires={roofs} colors={WARM} r={0.06} />
      {lamps.map((p, i) => (
        <group key={i} position={at(p.pos)}>
          <mesh position={[0, 1.3, 0]} material={candyMaterial()} castShadow>
            <cylinderGeometry args={[0.1, 0.11, 2.55, 12]} />
          </mesh>
          <group position={[p.pos[0] < 0 ? 0.13 : -0.13, 2.1, 0]} rotation-y={p.pos[0] < 0 ? Math.PI / 2 : -Math.PI / 2}>
            <Bow color="#d02a3a" s={1.5} />
          </group>
        </group>
      ))}
      {L.buildings.map((b) => {
        const doorH = b.kind === 'training' ? 2.8 : b.kind === 'barn' ? 3 : 2;
        return (
          <group key={b.id} position={[b.pos[0], G.height(b.pos[0], b.pos[1]) - 0.15, b.pos[1]]} rotation-y={b.rot}>
            <group position={[0, 0.3 + doorH * 0.68, b.size[2] / 2 + 0.16]} scale={b.kind === 'house' || b.kind === 'lab' ? 0.95 : 1.4}>
              <Wreath />
            </group>
          </group>
        );
      })}
      <group position={at(TREE_POS)}>
        <ChristmasTree />
        {/* small parcels heaped under the boughs (scenery only) */}
        {([[1.3, 0.5, '#2f8a4a', '#ffe9b0', 0.75], [0.7, 1.4, '#3a6ad0', '#ffffff', 0.6], [-0.9, 1.25, '#d8a52a', '#c8283a', 0.8], [-1.45, 0.2, '#b83040', '#ffffff', 0.65], [0.4, -1.45, '#8a4ac0', '#ffe9b0', 0.7]] as const).map(([x, z, box, ribbon, s], i) => (
          <group key={i} position={[x, 0, z]} rotation-y={i * 0.8}>
            <GiftBox box={box} ribbon={ribbon} s={s} />
            <group position={[0, 0.53 * s, 0]} scale={s * 1.2}>
              <Bow color={ribbon} />
            </group>
          </group>
        ))}
      </group>
      {SNOWMEN.map((m, i) => (
        <group key={i} position={at(m.pos)} rotation-y={m.rot} scale={m.s}>
          <Snowman scarf={m.scarf} />
        </group>
      ))}
      {GIFTS.map((g) => (
        <Present key={g.id} g={g} y={G.height(g.pos[0], g.pos[1])} />
      ))}
    </group>
  );
}

/** Everything added to an outdoor region. */
export function WorldDecorations() {
  const L = useRegion();
  if (!season) return null;
  return (
    <group>
      <Snowfall />
      {L.region === 'verdant-meadow' && <VillageDecorations />}
      {season === 'newyear' && L.region === 'verdant-meadow' && (
        <>
          <group position={[0, -5, -40]} scale={2}>
            <Fireworks spark={3} />
          </group>
          <group position={[0, -5, 84]} rotation-y={Math.PI} scale={2}>
            <Fireworks spark={3} />
          </group>
        </>
      )}
    </group>
  );
}

// ------------------------------------------------------------------ stadium, battles and the Training Center

function StadiumDecorations() {
  const { low, high } = useMemo(() => {
    const ring = (r: number, y: number, n: number, sag: number, step: number) =>
      Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
        return hang([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(b) * r, y, Math.sin(b) * r], sag, step);
      });
    return { low: ring(16.05, 1.36, 36, 0.4, 0.42), high: ring(20.95, 5.35, 30, 0.5, 0.6) };
  }, []);
  return (
    <group>
      <Lights wires={low} r={0.075} />
      <Lights wires={high} colors={WARM} r={0.09} />
      {[Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75].map((a) => (
        <group key={a} position={[Math.cos(a) * 13.2, 0, Math.sin(a) * 13.2]}>
          <ChristmasTree scale={0.62} />
        </group>
      ))}
    </group>
  );
}

/** Added to the stadium (title, intro, gauntlet) and to battles in the open. */
export function StageDecorations({ stage, screen }: { stage: string; screen: string }) {
  if (!season || stage === 'training') return null;
  return (
    <group>
      <Snowfall />
      {stage === 'stadium' && <StadiumDecorations />}
      {season === 'newyear' && screen === 'title' && <TitleFireworks />}
    </group>
  );
}

/** Added to the Training Center: trees in the two pots and lights around the walls. */
export function HallDecorations({ halfX, halfZ }: { halfX: number; halfZ: number }) {
  const wires = useMemo(() => {
    const y = 5.9, out: P3[][] = [], x = halfX - 0.12, z = halfZ - 0.12;
    const side = (a: P3, b: P3, n: number) => {
      for (let i = 0; i < n; i++) {
        const at = (t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1], a[2] + (b[2] - a[2]) * t];
        out.push(hang(at(i / n), at((i + 1) / n), 0.45, 0.42));
      }
    };
    side([-x, y, -z], [x, y, -z], 7);
    side([-x, y, z], [x, y, z], 7);
    side([-x, y, -z], [-x, y, z], 6);
    side([x, y, -z], [x, y, z], 6);
    return out;
  }, [halfX, halfZ]);
  if (!season) return null;
  return (
    <group>
      <Lights wires={wires} r={0.07} />
      {[-12.5, 12.5].map((x) => (
        <group key={x} position={[x, 0.45, 8.5]}>
          <ChristmasTree scale={0.4} snow={false} />
        </group>
      ))}
    </group>
  );
}
