import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { gameClock } from '../../store/cameraStore';
import type { VfxRequest } from '../../store/fxStore';
import { hash, SoftPoints, type ParticleOut } from './SoftPoints';

export interface EffectProps {
  req: VfxRequest;
  from: THREE.Vector3; // attacker chest
  to: THREE.Vector3; // target chest
  impactAt: number;
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const tmp = new THREE.Vector3();

function useProgress(req: VfxRequest) {
  return () => clamp01((gameClock.t - req.start) / req.duration);
}

/** Point on a parabolic arc between a and b. */
function arc(a: THREE.Vector3, b: THREE.Vector3, p: number, height: number, out: THREE.Vector3) {
  out.copy(a).lerp(b, p);
  out.y += Math.sin(p * Math.PI) * height;
  return out;
}

/** Radial burst particles around `c`, active for p in [start, 1]. */
function burst(i: number, o: ParticleOut, c: THREE.Vector3, p: number, start: number, radius: number, size: number) {
  const q = (p - start) / (1 - start);
  if (q < 0) return;
  const th = hash(i, 1) * Math.PI * 2;
  const ph = Math.acos(hash(i, 2) * 2 - 1);
  const r = radius * (1 - Math.pow(1 - q, 3)) * (0.5 + hash(i, 3) * 0.7);
  o.x = c.x + Math.sin(ph) * Math.cos(th) * r;
  o.y = c.y + Math.cos(ph) * r * 0.8 + q * 0.2;
  o.z = c.z + Math.sin(ph) * Math.sin(th) * r;
  o.size = size * (1 - q * 0.6);
  o.alpha = 1 - q;
}

function Glow({ position, color, intensity, distance = 5 }: { position: THREE.Vector3; color: string; intensity: number; distance?: number }) {
  return <pointLight position={position} color={color} intensity={intensity} distance={distance} decay={2} />;
}

// ---------------- Projectile family (fireball, energy ball, shadow orb) ----------------
function Projectile({ req, from, to, impactAt, core, trailColor, wobble = 0, arcH = 0.7, headSize = 0.22, hollow }: EffectProps & { core: string; trailColor: string; wobble?: number; arcH?: number; headSize?: number; hollow?: string }) {
  const prog = useProgress(req);
  const head = useRef<THREE.Mesh>(null);
  const light = useRef<THREE.PointLight>(null);
  const headPos = (p: number, out: THREE.Vector3) => {
    arc(from, to, clamp01(p / impactAt), arcH, out);
    if (wobble) {
      out.x += Math.sin(p * 30) * wobble * (1 - p);
      out.y += Math.cos(p * 23) * wobble * (1 - p);
    }
    return out;
  };
  useFrame(() => {
    const p = prog();
    const flying = p < impactAt;
    if (head.current) {
      head.current.visible = flying;
      headPos(p, head.current.position);
      head.current.scale.setScalar(headSize * (0.6 + Math.min(1, p * 6) * 0.4) * (1 + Math.sin(p * 80) * 0.08));
    }
    if (light.current) {
      headPos(Math.min(p, impactAt), light.current.position);
      light.current.intensity = flying ? 6 : 14 * Math.max(0, 1 - (p - impactAt) / (1 - impactAt)) ** 2;
    }
  });
  const trail = (i: number, o: ParticleOut) => {
    const p = prog();
    const d = hash(i, 0) * 0.22;
    const tp = p - d;
    if (tp < 0 || tp > impactAt) return;
    headPos(tp, tmp);
    const age = d / 0.22;
    o.x = tmp.x + (hash(i, 4) - 0.5) * 0.25 * age;
    o.y = tmp.y + (hash(i, 5) - 0.2) * 0.3 * age;
    o.z = tmp.z + (hash(i, 6) - 0.5) * 0.25 * age;
    o.size = headSize * 1.4 * (1 - age);
    o.alpha = 1 - age;
  };
  const boom = (i: number, o: ParticleOut) => burst(i, o, to, prog(), impactAt, 1.3, 0.28);
  return (
    <group>
      <mesh ref={head}>
        <sphereGeometry args={[1, 16, 12]} />
        <meshBasicMaterial color={core} toneMapped={false} transparent={!!hollow} opacity={hollow ? 0.45 : 1} depthWrite={!hollow} />
        {hollow && (
          // a light-swallowing core inside a thin glowing shell
          <mesh scale={0.72}>
            <sphereGeometry args={[1, 16, 12]} />
            <meshBasicMaterial color={hollow} />
          </mesh>
        )}
      </mesh>
      <pointLight ref={light} color={trailColor} distance={6} decay={2} />
      <SoftPoints count={70} color={trailColor} core={core} update={trail} />
      <SoftPoints count={60} color={trailColor} core={core} update={boom} />
    </group>
  );
}

export const Fireball = (p: EffectProps) => <Projectile {...p} core="#fff1a8" trailColor="#ff6a1f" headSize={0.24} />;
export const EnergyBall = (p: EffectProps) => <Projectile {...p} core="#ffffff" trailColor={p.req.color} headSize={0.2} arcH={0.4} />;
export const ShadowOrb = (p: EffectProps) => <Projectile {...p} core="#d6c2ff" trailColor="#5b2fb8" wobble={0.35} arcH={0.2} headSize={0.28} />;

// ---------------- Water beam ----------------
const beamVert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const beamFrag = /* glsl */ `
  uniform float uTime; uniform float uAlpha; uniform vec3 uColor;
  varying vec2 vUv;
  float n(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
  void main() {
    float bands = sin(vUv.y * 40.0 - uTime * 30.0) * 0.5 + 0.5;
    float swirl = sin(vUv.x * 6.2831 * 3.0 + vUv.y * 20.0 - uTime * 18.0) * 0.5 + 0.5;
    float a = (0.45 + 0.55 * bands * swirl) * uAlpha;
    vec3 col = mix(uColor, vec3(1.0), bands * 0.6);
    gl_FragColor = vec4(col * 1.4, a);
  }
`;

export function WaterBeam({ req, from, to, impactAt }: EffectProps) {
  const prog = useProgress(req);
  const beam = useRef<THREE.Mesh>(null);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uAlpha: { value: 1 }, uColor: { value: new THREE.Color('#3d8bff') } }), []);
  const dir = useMemo(() => to.clone().sub(from), [from, to]);
  const len = dir.length();
  const quat = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()), [dir]);
  useFrame(() => {
    const p = prog();
    uniforms.uTime.value = gameClock.t;
    const grow = clamp01(p / impactAt);
    const fade = p < 0.75 ? 1 : 1 - (p - 0.75) / 0.25;
    uniforms.uAlpha.value = fade;
    const m = beam.current;
    if (!m) return;
    const l = len * grow;
    m.scale.set(0.16 * fade + 0.04, l, 0.16 * fade + 0.04);
    m.position.copy(from).addScaledVector(dir, grow * 0.5);
  });
  const splash = (i: number, o: ParticleOut) => {
    const p = prog();
    const q = (p - impactAt) / (1 - impactAt);
    if (q < 0) return;
    const th = hash(i, 1) * Math.PI * 2;
    const sp = 0.8 + hash(i, 2) * 1.6;
    o.x = to.x + Math.cos(th) * sp * q;
    o.z = to.z + Math.sin(th) * sp * q;
    o.y = to.y + (2.6 * hash(i, 3) + 0.6) * q - 4.5 * q * q;
    o.size = 0.16 * (1 - q * 0.5);
    o.alpha = 1 - q;
  };
  return (
    <group>
      <mesh ref={beam} quaternion={quat}>
        <cylinderGeometry args={[1, 1, 1, 16, 1, true]} />
        <shaderMaterial vertexShader={beamVert} fragmentShader={beamFrag} uniforms={uniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
      </mesh>
      <SoftPoints count={90} color="#59a8ff" core="#e8f6ff" update={splash} />
      <Glow position={to} color="#59a8ff" intensity={4} />
    </group>
  );
}

// ---------------- Leaf storm ----------------
export function LeafStorm({ req, from, to, impactAt }: EffectProps) {
  const prog = useProgress(req);
  const count = 46;
  const ref = useRef<THREE.InstancedMesh>(null);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const e = useMemo(() => new THREE.Euler(), []);
  const s = useMemo(() => new THREE.Vector3(), []);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const geo = useMemo(() => {
    const g = new THREE.SphereGeometry(1, 8, 6);
    g.scale(0.12, 0.02, 0.22);
    return g;
  }, []);
  useFrame(() => {
    const p = prog();
    const mesh = ref.current;
    if (!mesh) return;
    for (let i = 0; i < count; i++) {
      const delay = hash(i, 0) * 0.3;
      const lp = clamp01((p - delay) / impactAt);
      const a = hash(i, 1) * Math.PI * 2 + lp * 9;
      const rad = (0.7 * (1 - lp) + 0.15) * (0.6 + hash(i, 2) * 0.6);
      pos.copy(from).lerp(to, lp);
      pos.x += Math.cos(a) * rad;
      pos.y += Math.sin(a) * rad * 0.8 + Math.sin(lp * Math.PI) * 0.4;
      pos.z += Math.sin(a) * rad * 0.6;
      const gone = p > 0.9 || lp <= 0;
      e.set(lp * 14 + i, lp * 9, i);
      q.setFromEuler(e);
      s.setScalar(gone ? 0 : 1 + (lp >= 1 ? (p - impactAt) * 3 : 0));
      m.compose(pos, q, s);
      mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  const boom = (i: number, o: ParticleOut) => burst(i, o, to, prog(), impactAt + 0.1, 1.0, 0.18);
  return (
    <group>
      <instancedMesh ref={ref} args={[geo, undefined, count]} frustumCulled={false}>
        <meshStandardMaterial color={req.color} emissive={req.color} emissiveIntensity={0.6} side={THREE.DoubleSide} />
      </instancedMesh>
      <SoftPoints count={40} color="#8dff7a" update={boom} />
    </group>
  );
}

// ---------------- Lightning ----------------
export function Lightning({ req, from, to, impactAt }: EffectProps) {
  const prog = useProgress(req);
  const [pointsA, pointsB] = useMemo(() => [Array.from({ length: 14 }, () => new THREE.Vector3()), Array.from({ length: 14 }, () => new THREE.Vector3())], []);
  const lineA = useRef<{ geometry: { setPositions: (a: number[]) => void } } | null>(null);
  const lineB = useRef<{ geometry: { setPositions: (a: number[]) => void } } | null>(null);
  const groupRef = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  const last = useRef(-1);
  const sky = useMemo(() => to.clone().add(new THREE.Vector3(0.6, 6, 0.4)), [to]);
  const regen = (pts: THREE.Vector3[], a: THREE.Vector3, b: THREE.Vector3, amp: number) => {
    const arr: number[] = [];
    pts.forEach((pt, i) => {
      const u = i / (pts.length - 1);
      pt.copy(a).lerp(b, u);
      const k = Math.sin(u * Math.PI) * amp;
      pt.x += (Math.random() - 0.5) * k;
      pt.y += (Math.random() - 0.5) * k;
      pt.z += (Math.random() - 0.5) * k;
      arr.push(pt.x, pt.y, pt.z);
    });
    return arr;
  };
  useFrame(() => {
    const p = prog();
    const vis = p > 0.08 && p < 0.75 && Math.floor(gameClock.t * 30) % 3 !== 0;
    if (groupRef.current) groupRef.current.visible = vis;
    if (light.current) light.current.intensity = vis ? 18 : 0;
    const step = Math.floor(gameClock.t * 22);
    if (step !== last.current) {
      last.current = step;
      lineA.current?.geometry.setPositions(regen(pointsA, from, to, 1.1));
      lineB.current?.geometry.setPositions(regen(pointsB, sky, to, 1.4));
    }
  });
  const sparks = (i: number, o: ParticleOut) => burst(i, o, to, prog(), impactAt, 1.2, 0.14);
  const init = useMemo(() => [from.toArray(), to.toArray()] as [number, number, number][], [from, to]);
  return (
    <group>
      <group ref={groupRef}>
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        <Line ref={lineA as any} points={init} color="#fff6a0" lineWidth={4} toneMapped={false} />
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        <Line ref={lineB as any} points={init} color="#ffe14d" lineWidth={6} toneMapped={false} />
      </group>
      <pointLight ref={light} position={to} color="#ffe14d" distance={8} decay={2} />
      <SoftPoints count={60} color="#ffd23d" update={sparks} />
    </group>
  );
}

// ---------------- Sludge ----------------
export function Sludge({ req, from, to, impactAt }: EffectProps) {
  const prog = useProgress(req);
  const blobs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const p = prog();
    blobs.current.forEach((b, i) => {
      if (!b) return;
      const d = i * 0.06;
      const lp = clamp01((p - d) / impactAt);
      arc(from, to, lp, 1.2 + i * 0.1, b.position);
      b.position.x += Math.sin(i * 2.1) * 0.15;
      b.visible = lp > 0 && lp < 1;
      b.scale.setScalar(0.11 + Math.sin(gameClock.t * 20 + i) * 0.015);
    });
  });
  const splat = (i: number, o: ParticleOut) => burst(i, o, to, prog(), impactAt + 0.1, 0.9, 0.2);
  return (
    <group>
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={i} ref={(m) => { blobs.current[i] = m; }}>
          <sphereGeometry args={[1, 12, 10]} />
          <meshStandardMaterial color="#9b3fd1" emissive="#7a1fb8" emissiveIntensity={1.2} roughness={0.2} />
        </mesh>
      ))}
      <SoftPoints count={50} color={req.color} core="#e6a8ff" update={splat} />
    </group>
  );
}

// ---------------- Dragon swirl ----------------
export function DragonSwirl({ req, from, to, impactAt }: EffectProps) {
  const prog = useProgress(req);
  const helix = (i: number, o: ParticleOut) => {
    const p = prog();
    const strand = i % 2;
    const d = hash(i, 0) * 0.3;
    const lp = clamp01((p - d) / impactAt);
    if (lp <= 0 || lp >= 1) return;
    tmp.copy(from).lerp(to, lp);
    const a = lp * 18 + strand * Math.PI;
    const r = 0.45 * (1 - lp * 0.5);
    o.x = tmp.x + Math.cos(a) * r;
    o.y = tmp.y + Math.sin(a) * r;
    o.z = tmp.z + Math.sin(a) * r * 0.5;
    o.size = 0.22;
    o.alpha = 1;
  };
  const boom = (i: number, o: ParticleOut) => burst(i, o, to, prog(), impactAt, 1.6, 0.3);
  return (
    <group>
      <SoftPoints count={120} color="#6a4dff" core="#c9b8ff" update={helix} />
      <SoftPoints count={70} color="#8f6bff" core="#ffffff" update={boom} />
      <Glow position={to} color="#6a4dff" intensity={5} />
    </group>
  );
}

// ---------------- Wind rings ----------------
export function WindRings({ req, from, to, impactAt }: EffectProps) {
  const prog = useProgress(req);
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  const quat = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), to.clone().sub(from).normalize()), [from, to]);
  useFrame(() => {
    const p = prog();
    rings.current.forEach((r, i) => {
      if (!r) return;
      const lp = clamp01((p - i * 0.08) / impactAt);
      r.position.copy(from).lerp(to, lp);
      r.scale.setScalar(0.2 + lp * 0.6);
      r.visible = lp > 0 && lp < 1;
      (r.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - lp * 0.5);
    });
  });
  const gust = (i: number, o: ParticleOut) => burst(i, o, to, prog(), impactAt, 1.1, 0.16);
  return (
    <group>
      {Array.from({ length: 4 }, (_, i) => (
        <mesh key={i} ref={(m) => { rings.current[i] = m; }} quaternion={quat}>
          <torusGeometry args={[1, 0.06, 8, 32]} />
          <meshBasicMaterial color="#e6f0ff" transparent opacity={0.8} toneMapped={false} />
        </mesh>
      ))}
      <SoftPoints count={40} color="#c8dcff" update={gust} />
    </group>
  );
}

// ---------------- Rock fall ----------------
export function RockFall({ req, to, impactAt }: EffectProps) {
  const prog = useProgress(req);
  const rocks = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const p = prog();
    rocks.current.forEach((r, i) => {
      if (!r) return;
      const land = impactAt * (0.7 + i * 0.08);
      const start = land - 0.3;
      const q = clamp01((p - start) / (land - start));
      const ox = (hash(i, 1) - 0.5) * 1.4;
      const oz = (hash(i, 2) - 0.5) * 1.4;
      r.position.set(to.x + ox, to.y + 5 * (1 - q * q) - 0.3 + (p > land ? Math.sin(clamp01((p - land) * 6) * Math.PI) * 0.3 : 0), to.z + oz);
      r.rotation.set(p * 9 + i, p * 7, i);
      r.visible = p > start && p < 0.95;
    });
  });
  const dust = (i: number, o: ParticleOut) => {
    burst(i, o, to, prog(), impactAt, 1.5, 0.35);
    o.y = Math.max(o.y, to.y - 0.4);
    o.alpha *= 0.6;
  };
  return (
    <group>
      {Array.from({ length: 5 }, (_, i) => (
        <mesh key={i} ref={(m) => { rocks.current[i] = m; }} scale={0.22 + hash(i, 4) * 0.18} castShadow>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#9b8460" roughness={0.95} />
        </mesh>
      ))}
      <SoftPoints count={60} color="#c9a978" core="#e8d8b8" update={dust} blending={THREE.NormalBlending} />
    </group>
  );
}

// ---------------- Physical impact ----------------
export function Impact({ req, to, impactAt }: EffectProps) {
  const prog = useProgress(req);
  const ring = useRef<THREE.Mesh>(null);
  useFrame(({ camera }) => {
    const p = prog();
    const q = clamp01((p - impactAt) / (1 - impactAt));
    const r = ring.current;
    if (!r) return;
    r.position.copy(to);
    r.quaternion.copy(camera.quaternion);
    r.scale.setScalar(0.2 + q * 1.6);
    r.visible = q > 0 && q < 1;
    (r.material as THREE.MeshBasicMaterial).opacity = 1 - q;
  });
  const stars = (i: number, o: ParticleOut) => burst(i, o, to, prog(), impactAt, 1.2, 0.22);
  return (
    <group>
      <mesh ref={ring}>
        <ringGeometry args={[0.7, 1, 32]} />
        <meshBasicMaterial color="#ffffff" transparent toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      <SoftPoints count={50} color={req.color} core="#ffffff" update={stars} />
    </group>
  );
}

// ---------------- Ice shards ----------------
/** A fan of spinning ice crystals that converge on the target, then a frost burst and drifting rime. */
export function IceShards({ req, from, to, impactAt }: EffectProps) {
  const prog = useProgress(req);
  const N = 7;
  const shards = useRef<(THREE.Mesh | null)[]>([]);
  const offs = useMemo(() => Array.from({ length: N }, (_, i) => new THREE.Vector3((hash(i, 1) - 0.5) * 1.4, (hash(i, 2) - 0.3) * 1.0, (hash(i, 3) - 0.5) * 1.4)), []);
  const dir = useMemo(() => to.clone().sub(from).normalize(), [from, to]);
  const q = useMemo(() => new THREE.Quaternion(), []);
  useFrame(() => {
    const p = prog();
    shards.current.forEach((s, i) => {
      if (!s) return;
      const lp = clamp01((p - i * 0.035) / impactAt);
      s.visible = lp > 0 && lp < 1;
      // fan out from the attacker, then converge
      s.position.copy(from).lerp(to, lp).addScaledVector(offs[i], Math.sin(lp * Math.PI) * 0.9);
      q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      s.quaternion.copy(q);
      s.rotateY(p * 14 + i);
      s.scale.setScalar(0.18 + 0.08 * hash(i, 4));
    });
  });
  const frost = (i: number, o: ParticleOut) => {
    burst(i, o, to, prog(), impactAt, 1.5, 0.2);
    o.y -= (prog() - impactAt) * 0.6; // rime settles
  };
  return (
    <group>
      {Array.from({ length: N }, (_, i) => (
        <mesh key={i} ref={(m) => { shards.current[i] = m; }}>
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#d8f6ff" emissive="#7fdcec" emissiveIntensity={0.9} roughness={0.1} metalness={0.1} transparent opacity={0.9} />
        </mesh>
      ))}
      <SoftPoints count={80} color="#9fe8ff" core="#ffffff" update={frost} />
      <Glow position={to} color="#9fe8ff" intensity={4} />
    </group>
  );
}

// ---------------- Dark: void orb and shadow claw ----------------
export const VoidOrb = (p: EffectProps) => <Projectile {...p} core="#b06aff" trailColor="#4a1a6a" hollow="#0c0412" wobble={0.2} arcH={0.25} headSize={0.3} />;

/** Three dark claw slashes raked across the target. */
export function ShadowClaw({ req, to, impactAt }: EffectProps) {
  const prog = useProgress(req);
  const slashes = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ camera }) => {
    const p = prog();
    slashes.current.forEach((s, i) => {
      if (!s) return;
      const start = impactAt - 0.12 + i * 0.06;
      const k = clamp01((p - start) / 0.25);
      s.visible = k > 0 && k < 1;
      s.position.copy(to).add(new THREE.Vector3((i - 1) * 0.34, 0.1, 0.4).applyQuaternion(camera.quaternion));
      s.quaternion.copy(camera.quaternion);
      s.rotateZ(-0.6);
      s.scale.set(0.12 + 0.16 * Math.sin(k * Math.PI), 0.5 + k * 1.7, 1);
      (s.material as THREE.MeshBasicMaterial).opacity = Math.sin(k * Math.PI);
    });
  });
  const smoke = (i: number, o: ParticleOut) => {
    burst(i, o, to, prog(), impactAt, 1.1, 0.3);
    o.alpha *= 0.8;
  };
  // a slash is a soft-edged blade: bright centre fading to the edges
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 128;
    const g = c.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 16, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, 'rgba(255,255,255,1)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 16, 128);
    const t = new THREE.CanvasTexture(c);
    return t;
  }, []);
  return (
    <group>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(m) => { slashes.current[i] = m; }}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial color="#ff4a8a" map={tex} transparent toneMapped={false} side={THREE.DoubleSide} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      ))}
      <SoftPoints count={50} color="#7a2ab8" core="#e0a0ff" update={smoke} />
      <Glow position={to} color="#c84aff" intensity={3} />
    </group>
  );
}

// ---------------- Psychic rings ----------------
/** Concentric pink rings pulse from the attacker's brow while motes spiral into the target. */
export function PsyRings({ req, from, to, impactAt }: EffectProps) {
  const prog = useProgress(req);
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  const quat = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), to.clone().sub(from).normalize()), [from, to]);
  useFrame(() => {
    const p = prog();
    rings.current.forEach((r, i) => {
      if (!r) return;
      const lp = clamp01((p - i * 0.1) / impactAt);
      r.position.copy(from).lerp(to, lp);
      r.scale.setScalar(0.25 + Math.sin(lp * Math.PI) * 0.5 + lp * 0.3);
      r.rotation.z = p * 6;
      r.visible = lp > 0 && lp < 1;
      (r.material as THREE.MeshBasicMaterial).opacity = 0.85 * Math.sin(lp * Math.PI * 0.9 + 0.2);
    });
  });
  const motes = (i: number, o: ParticleOut) => {
    const p = prog();
    const d = hash(i, 0) * 0.35;
    const lp = clamp01((p - d) / impactAt);
    if (lp <= 0) return;
    if (lp >= 1) return burst(i, o, to, p, impactAt, 1.3, 0.2);
    tmp.copy(from).lerp(to, lp);
    const a = lp * 14 + hash(i, 1) * 6.28;
    const r = 0.6 * (1 - lp);
    o.x = tmp.x + Math.cos(a) * r;
    o.y = tmp.y + Math.sin(a) * r;
    o.z = tmp.z + Math.sin(a * 0.7) * r;
    o.size = 0.16;
    o.alpha = 1;
  };
  return (
    <group>
      {Array.from({ length: 4 }, (_, i) => (
        <mesh key={i} ref={(m) => { rings.current[i] = m; }} quaternion={quat}>
          <torusGeometry args={[1, 0.05, 8, 40]} />
          <meshBasicMaterial color="#ff8ac4" transparent opacity={0.85} toneMapped={false} />
        </mesh>
      ))}
      <SoftPoints count={90} color="#ff5fa8" core="#ffe0f0" update={motes} />
      <Glow position={to} color="#ff5fa8" intensity={4} />
    </group>
  );
}

// ---------------- Self/target auras ----------------
export function Aura({ req, to, mode }: EffectProps & { mode: 'up' | 'down' | 'cloud' | 'heal' }) {
  const prog = useProgress(req);
  const base = useMemo(() => to.clone().setY(to.y - 0.5), [to]);
  const update = (i: number, o: ParticleOut) => {
    const p = prog();
    const d = hash(i, 0) * 0.5;
    const q = clamp01((p - d) / 0.5);
    if (q <= 0 || q >= 1) return;
    const a = hash(i, 1) * Math.PI * 2 + q * (mode === 'cloud' ? 2 : 4);
    const r = mode === 'cloud' ? 0.4 + q * 0.6 : 0.65;
    const h = mode === 'down' ? 1.8 - q * 1.8 : mode === 'cloud' ? 0.6 + hash(i, 2) * 0.8 : q * 1.9;
    o.x = base.x + Math.cos(a) * r;
    o.y = base.y + h;
    o.z = base.z + Math.sin(a) * r;
    o.size = mode === 'cloud' ? 0.35 : 0.14;
    o.alpha = Math.sin(q * Math.PI) * (mode === 'cloud' ? 0.7 : 1);
  };
  return <SoftPoints count={mode === 'cloud' ? 50 : 70} color={req.color} core={mode === 'heal' ? '#eafff0' : '#ffffff'} update={update} />;
}
