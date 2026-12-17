// Battle backdrops for battles started from the world: an open meadow field and the Training Center ring.
// The battle positions/camera are unchanged (scene/positions.ts); only the surroundings differ from the stadium.
import { useEffect, useMemo, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { Sky } from '@react-three/drei';
import * as THREE from 'three';
import { rng } from '../scatter';
import { PLATFORM_Y } from '../../scene/positions';
import { DUSK, seasonal } from '../../season'; // season: winter colours below
import { snowCapped } from '../../season/snow'; // season
import { SeasonSky } from '../../season/Decorations'; // season

/** Sets the scene background colour and fog (JSX `attach` would bind them to a parent group, not the scene). */
export function Atmos({ bg, fog, near, far }: { bg: string; fog: string; near: number; far: number }) {
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    scene.background = new THREE.Color(bg);
    scene.fog = new THREE.Fog(fog, near, far);
  }, [scene, bg, fog, near, far]);
  return null;
}

function Ring({ items, geo, mat }: { items: { x: number; z: number; s: number; r: number }[]; geo: THREE.BufferGeometry; mat: THREE.Material }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = new THREE.Matrix4();
    items.forEach((t, i) => {
      m.compose(new THREE.Vector3(t.x, 0, t.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.r), new THREE.Vector3(t.s, t.s, t.s));
      ref.current!.setMatrixAt(i, m);
    });
    ref.current!.instanceMatrix.needsUpdate = true;
    ref.current!.computeBoundingSphere();
  }, [items]);
  return <instancedMesh ref={ref} args={[geo, mat, items.length]} castShadow />;
}

export function MeadowBackdrop() {
  const r = useMemo(() => rng(42), []);
  const trees = useMemo(
    () =>
      Array.from({ length: 70 }, (_, i) => {
        const a = (i / 70) * Math.PI * 2 + r() * 0.1;
        const d = 17 + r() * 16;
        return { x: Math.cos(a) * d, z: Math.sin(a) * d, s: 0.9 + r() * 0.7, r: r() * 6 };
      }),
    [r],
  );
  const tufts = useMemo(
    () =>
      Array.from({ length: 900 }, () => {
        const a = r() * Math.PI * 2, d = 4.5 + Math.sqrt(r()) * 13;
        return { x: Math.cos(a) * d, z: Math.sin(a) * d, s: 0.7 + r() * 0.8, r: r() * 6 };
      }),
    [r],
  );
  const g = useMemo(
    () => ({
      trunk: new THREE.CylinderGeometry(0.22, 0.34, 3, 7).translate(0, 1.5, 0),
      crown: new THREE.IcosahedronGeometry(1.9, 1).translate(0, 3.8, 0),
      tuft: new THREE.ConeGeometry(0.12, 0.6, 4).translate(0, 0.3, 0),
      trunkM: new THREE.MeshStandardMaterial({ color: '#6a4a30', roughness: 0.9 }),
      crownM: snowCapped(new THREE.MeshStandardMaterial({ color: seasonal('#4f9a3c', '#6f9478'), roughness: 0.8, flatShading: true })),
      tuftM: new THREE.MeshStandardMaterial({ color: seasonal('#5ea846', '#a9ccc2'), roughness: 0.9 }),
    }),
    [],
  );
  useEffect(() => () => Object.values(g).forEach((x) => x.dispose()), [g]);
  return (
    <group>
      <Atmos bg={seasonal('#a8d0f0', '#b9cfe6', DUSK)} fog={seasonal('#cfe2ef', '#d3dfec', DUSK)} near={30} far={80} />
      <SeasonSky> {/* season */}
        <Sky distance={450} sunPosition={[60, 40, 30]} turbidity={4.5} rayleigh={1} />
      </SeasonSky>
      <hemisphereLight args={['#dceeff', seasonal('#5a7a3a', '#a9bbd2'), seasonal(0.7, 1.65, 1.25)]} />
      <directionalLight position={[10, 16, 7]} intensity={seasonal(2.5, 3.1, 1.9)} color={seasonal('#fff2dc', '#ffe0bc', '#ffb98c')} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-16} shadow-camera-right={16} shadow-camera-top={16} shadow-camera-bottom={-16} shadow-bias={-0.0005} />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[60, 48]} />
        <meshStandardMaterial color={seasonal('#6fae48', '#ccd9ea')} roughness={0.95} />
      </mesh>
      {/* worn battle patches under each side */}
      {[[-2.4, 2.2], [2.4, -2.2]].map(([x, z], i) => (
        <mesh key={i} rotation-x={-Math.PI / 2} position={[x, PLATFORM_Y - 0.14, z]} receiveShadow>
          <circleGeometry args={[1.8, 28]} />
          <meshStandardMaterial color={seasonal('#b8a070', '#9a8c7c')} roughness={1} />
        </mesh>
      ))}
      <Ring items={trees} geo={g.trunk} mat={g.trunkM} />
      <Ring items={trees} geo={g.crown} mat={g.crownM} />
      <Ring items={tufts} geo={g.tuft} mat={g.tuftM} />
    </group>
  );
}

export function TrainingBackdrop() {
  return (
    <group>
      <Atmos bg="#2a2a32" fog="#3a3a44" near={25} far={60} />
      <ambientLight intensity={0.6} color="#fff4e8" />
      <hemisphereLight args={['#fff8f0', '#8a7a6a', 0.6]} />
      <directionalLight position={[6, 14, 8]} intensity={2} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={12} shadow-camera-bottom={-12} />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color="#d8c8a8" roughness={0.6} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.01, 0]} receiveShadow>
        <circleGeometry args={[6.5, 48]} />
        <meshStandardMaterial color="#6ab04a" roughness={0.9} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, 0]}>
        <ringGeometry args={[6.2, 6.5, 48]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[Math.sin((i * Math.PI) / 2) * 16, 4, Math.cos((i * Math.PI) / 2) * 16]} rotation-y={(i * Math.PI) / 2 + Math.PI}>
          <planeGeometry args={[32, 8]} />
          <meshStandardMaterial color="#f4ece0" roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {[[-6, 5.5, -6], [6, 5.5, 6], [6, 5.5, -6], [-6, 5.5, 6]].map((p, i) => (
        <pointLight key={i} position={p as [number, number, number]} intensity={14} distance={20} color="#fff0d8" />
      ))}
    </group>
  );
}

/** Battle backdrops by key (world/biomes.ts `backdrop`, interiors' `backdrop`). New regions register theirs here. */
export const BACKDROPS: Record<string, () => React.JSX.Element> = {
  meadow: MeadowBackdrop,
  training: TrainingBackdrop,
};

export function BattleBackdrop({ id }: { id: string }) {
  const B = BACKDROPS[id] ?? MeadowBackdrop;
  return <B key={id} />;
}
