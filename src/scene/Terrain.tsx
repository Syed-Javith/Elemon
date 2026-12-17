import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TYPE_COLORS, TYPE_IDS } from '../data/types';
import { ENEMY_POS, PLAYER_POS } from './positions';
import { season, seasonal } from '../season'; // season: winter colours below
import { snowRef } from '../season/snow'; // season

const FROST = new THREE.Color('#9fb6c2'); // season

const rand = (() => {
  let s = 1337;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
})();

function Grass({ count = 7000 }: { count?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const w = 0.05;
    const h = 0.38;
    g.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, 0, h, 0], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0.3, 1, 0, 0.3, 1, 0, 1, 0.2], 3));
    return g;
  }, []);
  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: seasonal('#5fae45', '#ffffff'), side: THREE.DoubleSide, roughness: 0.9 });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float hgt = position.y / 0.38;
           vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
           float sway = sin(uTime * 1.8 + wp.x * 0.45 + wp.z * 0.3) * 0.5 + sin(uTime * 3.1 + wp.z * 0.9) * 0.25;
           transformed.x += sway * 0.12 * hgt * hgt;
           transformed.z += cos(uTime * 1.3 + wp.x * 0.6) * 0.05 * hgt * hgt;`,
        );
    };
    return m;
  }, [uniforms]);

  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const color = new THREE.Color();
    for (let i = 0; i < count; i++) {
      // Ring between the battlefield and the stand wall, plus a patch outside the stadium.
      const outside = i > count * 0.75;
      const r = outside ? 21 + rand() * 20 : 9.2 + Math.sqrt(rand()) * 6.2;
      const a = rand() * Math.PI * 2;
      const pos = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
      q.setFromEuler(new THREE.Euler(0, rand() * Math.PI, 0));
      const sc = 0.7 + rand() * 0.9;
      m.compose(pos, q, new THREE.Vector3(sc, sc * (0.8 + rand() * 0.6), sc));
      mesh.setMatrixAt(i, m);
      color.setHSL(0.27 + rand() * 0.06, 0.5 + rand() * 0.2, 0.32 + rand() * 0.15);
      if (season) color.lerp(FROST, 0.86);
      mesh.setColorAt(i, color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [count]);

  useFrame((_, dt) => {
    uniforms.uTime.value += dt;
  });

  return <instancedMesh ref={ref} args={[geometry, material, count]} receiveShadow frustumCulled={false} />;
}

function Crowd() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const seats = useMemo(() => {
    const out: { p: THREE.Vector3; c: THREE.Color; phase: number }[] = [];
    for (let tier = 0; tier < 4; tier++) {
      const r = 16.9 + tier * 1.1;
      const y = 1.55 + tier * 0.75;
      const n = Math.floor(2 * Math.PI * r * 1.4);
      for (let i = 0; i < n; i++) {
        if (rand() < 0.22) continue;
        const a = (i / n) * Math.PI * 2;
        const c = new THREE.Color().setHSL(rand(), 0.55, 0.5);
        out.push({ p: new THREE.Vector3(Math.cos(a) * r, y + 0.25, Math.sin(a) * r), c, phase: rand() * 10 });
      }
    }
    return out;
  }, []);

  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    seats.forEach((s, i) => mesh.setColorAt(i, s.c));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [seats]);

  const m = useMemo(() => new THREE.Matrix4(), []);
  const v = useMemo(() => new THREE.Vector3(), []);
  const one = useMemo(() => new THREE.Vector3(1, 1, 1), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < seats.length; i++) {
      const s = seats[i];
      v.copy(s.p);
      v.y += Math.max(0, Math.sin(t * 3 + s.phase)) * 0.12;
      m.compose(v, q, one);
      mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, seats.length]} castShadow frustumCulled={false}>
      <capsuleGeometry args={[0.16, 0.25, 3, 6]} />
      <meshStandardMaterial roughness={0.8} />
    </instancedMesh>
  );
}

function Platform({ position, color }: { position: THREE.Vector3; color: string }) {
  return (
    <group position={[position.x, 0, position.z]}>
      <mesh position={[0, 0.07, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[1.45, 1.6, 0.14, 48]} />
        <meshStandardMaterial color="#cfc6b4" roughness={0.75} />
      </mesh>
      <mesh position={[0, 0.142, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[1.05, 1.25, 48]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.5} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.141, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[1.05, 48]} />
        <meshStandardMaterial color="#e3dccd" roughness={0.7} />
      </mesh>
    </group>
  );
}

function FieldLines() {
  const mat = <meshStandardMaterial color="#f4f7f0" roughness={0.6} />;
  return (
    <group position={[0, 0.012, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[1.6, 1.72, 64]} />
        {mat}
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 4]} receiveShadow>
        <planeGeometry args={[0.1, 12]} />
        {mat}
      </mesh>
      {/* boundary */}
      {[
        [0, 4.6, 14.2, 0.12],
        [0, -4.6, 14.2, 0.12],
        [7.05, 0, 0.12, 9.3],
        [-7.05, 0, 0.12, 9.3],
      ].map(([x, z, w, d], i) => (
        <mesh key={i} position={[x, 0, z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[w, d]} />
          {mat}
        </mesh>
      ))}
    </group>
  );
}

function Stands() {
  return (
    <group>
      {/* inner wall */}
      <mesh position={[0, 0.7, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[16.2, 16.2, 1.4, 96, 1, true]} />
        <meshStandardMaterial color="#3a4a6b" side={THREE.DoubleSide} roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.42, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[16.2, 16.5, 96]} />
        <meshStandardMaterial color="#ffd23d" emissive="#ffb000" emissiveIntensity={0.4} />
      </mesh>
      {/* stepped tiers */}
      {[0, 1, 2, 3].map((tier) => (
        <mesh key={tier} position={[0, 0.75 + tier * 0.375 + 0.375, 0]} receiveShadow>
          <cylinderGeometry args={[16.5 + (tier + 1) * 1.1, 16.5 + (tier + 1) * 1.1, 1.5 + tier * 0.75, 96, 1, true]} />
          <meshStandardMaterial color={tier % 2 ? '#56607a' : '#4a5470'} side={THREE.BackSide} roughness={0.85} />
        </mesh>
      ))}
      {[0, 1, 2, 3].map((tier) => (
        <mesh key={`top${tier}`} position={[0, 1.5 + tier * 0.75, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <ringGeometry args={[16.5 + tier * 1.1, 16.5 + (tier + 1) * 1.1, 96]} />
          <meshStandardMaterial color={tier % 2 ? '#6b7590' : '#5d6782'} roughness={0.85} />
        </mesh>
      ))}
      {/* outer shell */}
      <mesh position={[0, 2.6, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[21.1, 21.6, 5.2, 96, 1, true]} />
        <meshStandardMaterial color="#2c3550" side={THREE.DoubleSide} roughness={0.8} />
      </mesh>
      <Crowd />
    </group>
  );
}

function Floodlights() {
  return (
    <group>
      {[45, 135, 225, 315].map((deg) => {
        const a = (deg * Math.PI) / 180;
        const r = 22.5;
        return (
          <group key={deg} position={[Math.cos(a) * r, 0, Math.sin(a) * r]} rotation={[0, -a + Math.PI / 2, 0]}>
            <mesh position={[0, 6, 0]} castShadow>
              <cylinderGeometry args={[0.18, 0.28, 12, 10]} />
              <meshStandardMaterial color="#8892a8" metalness={0.6} roughness={0.4} />
            </mesh>
            <mesh position={[0, 12.2, 0]} rotation={[0.35, 0, 0]}>
              <boxGeometry args={[2.6, 1.4, 0.3]} />
              <meshStandardMaterial color="#f8f6e8" emissive="#fff6d0" emissiveIntensity={2.2} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function Banners() {
  return (
    <group>
      {TYPE_IDS.map((t, i) => {
        const a = (i / TYPE_IDS.length) * Math.PI * 2 + 0.15;
        const r = 21.3;
        return (
          <group key={t} position={[Math.cos(a) * r, 5.2, Math.sin(a) * r]} rotation={[0, -a - Math.PI / 2, 0]}>
            <mesh position={[0, 1.2, 0]}>
              <cylinderGeometry args={[0.05, 0.05, 2.6, 6]} />
              <meshStandardMaterial color="#ddd" />
            </mesh>
            <mesh position={[0.55, 1.9, 0]}>
              <planeGeometry args={[1.1, 0.7]} />
              <meshStandardMaterial color={TYPE_COLORS[t]} side={THREE.DoubleSide} emissive={TYPE_COLORS[t]} emissiveIntensity={0.25} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function Scenery() {
  const trees = useMemo(
    () =>
      Array.from({ length: 70 }, () => {
        const a = rand() * Math.PI * 2;
        const r = 26 + rand() * 26;
        return { x: Math.cos(a) * r, z: Math.sin(a) * r, s: 1.2 + rand() * 1.6, hue: 0.28 + rand() * 0.08 };
      }),
    [],
  );
  const rocks = useMemo(
    () =>
      Array.from({ length: 30 }, () => {
        const a = rand() * Math.PI * 2;
        const r = 23 + rand() * 25;
        return { x: Math.cos(a) * r, z: Math.sin(a) * r, s: 0.4 + rand() * 1.1, ry: rand() * 6 };
      }),
    [],
  );
  return (
    <group>
      {trees.map((t, i) => (
        <group key={i} position={[t.x, 0, t.z]} scale={t.s}>
          <mesh position={[0, 0.6, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.18, 1.2, 6]} />
            <meshStandardMaterial color="#6b4a2f" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.8, 0]} castShadow>
            <coneGeometry args={[0.9, 1.8, 8]} />
            <meshStandardMaterial ref={snowRef} color={new THREE.Color().setHSL(t.hue, 0.45, 0.3)} roughness={0.85} />
          </mesh>
          <mesh position={[0, 2.6, 0]} castShadow>
            <coneGeometry args={[0.65, 1.3, 8]} />
            <meshStandardMaterial ref={snowRef} color={new THREE.Color().setHSL(t.hue, 0.45, 0.36)} roughness={0.85} />
          </mesh>
        </group>
      ))}
      {rocks.map((r, i) => (
        <mesh key={i} position={[r.x, r.s * 0.3, r.z]} rotation={[0, r.ry, 0]} scale={[r.s, r.s * 0.7, r.s]} castShadow receiveShadow>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial ref={snowRef} color="#8a8578" roughness={0.95} />
        </mesh>
      ))}
    </group>
  );
}

export function Terrain() {
  return (
    <group>
      {/* ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[90, 64]} />
        <meshStandardMaterial color={seasonal('#4f8f3a', '#b4c5da')} roughness={1} />
      </mesh>
      {/* battlefield */}
      <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[15, 10]} />
        <meshStandardMaterial color={seasonal('#c9b27f', '#9d958c')} roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[16.2, 96]} />
        <meshStandardMaterial color={seasonal('#5c9c43', '#bccbdf')} roughness={1} />
      </mesh>
      <FieldLines />
      <Platform position={PLAYER_POS} color="#3d8bff" />
      <Platform position={ENEMY_POS} color="#ff5a4a" />
      <Grass />
      <Stands />
      <Floodlights />
      <Banners />
      <Scenery />
    </group>
  );
}
