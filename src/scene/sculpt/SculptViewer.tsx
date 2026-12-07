// Dev-only creature inspector: open the dev server with `?sculpt=<speciesId>` (or `?sculpt` for a picker).
// Orbit with the mouse; buttons trigger battle animations. Not part of the game build's UI.
import { useEffect, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { SPECIES, speciesHeight } from '../../data/species';
import { gameClock } from '../../store/cameraStore';
import { useFx, type AnimName } from '../../store/fxStore';
import { CreatureActor } from '../CreatureModel';

function Frame({ id }: { id: string }) {
  const { camera, controls } = useThree() as unknown as { camera: THREE.PerspectiveCamera; controls: { target: THREE.Vector3; update(): void } | null };
  useEffect(() => {
    const h = speciesHeight(id);
    camera.position.set(1.15 * h + 0.6, 0.75 * h + 0.3, 1.6 * h + 0.8);
    controls?.target.set(0, h * 0.5, 0);
    controls?.update();
  }, [id, camera, controls]);
  return null;
}

/** Dev hook: step frames by hand and orbit to a named view (rAF stops while the page is hidden). */
function Stepper({ id }: { id: string }) {
  const { advance, camera, controls } = useThree() as unknown as { advance: (t: number) => void; camera: THREE.PerspectiveCamera; controls: { target: THREE.Vector3; update(): void } | null };
  useEffect(() => {
    const w = window as unknown as { __step: (n: number, ms?: number) => void; __view: (yawDeg: number, dist?: number, lift?: number) => void };
    w.__step = (n, ms = 33) => {
      for (let i = 0; i < n; i++) {
        const until = performance.now() + ms;
        while (performance.now() < until) {
          /* busy-wait so each frame sees a real delta */
        }
        advance(performance.now());
      }
    };
    // yaw 0 = looking at the face (+Z), 90 = the creature's left side
    w.__view = (yawDeg, dist = 1, lift = 0.15) => {
      const h = speciesHeight(id);
      const r = (1.9 * h + 0.9) * dist, a = (yawDeg * Math.PI) / 180;
      camera.position.set(Math.sin(a) * r, h * (0.55 + lift), Math.cos(a) * r);
      controls?.target.set(0, h * 0.5, 0);
      controls?.update();
    };
  }, [advance, camera, controls, id]);
  return null;
}

function Clock() {
  useFrame((_, dt) => {
    gameClock.t += Math.min(dt, 0.1);
  });
  return null;
}

const ORIGIN = new THREE.Vector3(0, 0, 0);
const ANIMS: AnimName[] = ['idle', 'enter', 'attack', 'special', 'hit', 'buff', 'dodge', 'faint'];

export default function SculptViewer({ initial }: { initial: string }) {
  const ids = Object.keys(SPECIES);
  const [id, setId] = useState(ids.includes(initial) ? initial : ids[0]);
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#1d2330' }}>
      <Canvas shadows camera={{ position: [1.6, 1.1, 2.2], fov: 40 }} dpr={[1, 2]}>
        <Clock />
        <color attach="background" args={['#1d2330']} />
        <hemisphereLight args={['#dfe9ff', '#3a3226', 0.6]} />
        <directionalLight position={[3, 5, 2]} intensity={2.2} castShadow shadow-mapSize={[2048, 2048]} />
        <Environment resolution={256}>
          <Lightformer intensity={2} position={[0, 4, -3]} scale={[8, 2, 1]} />
          <Lightformer intensity={1.2} position={[-4, 2, 2]} scale={[2, 4, 1]} color="#ffd9b0" />
        </Environment>
        <mesh rotation-x={-Math.PI / 2} receiveShadow>
          <circleGeometry args={[3, 48]} />
          <meshStandardMaterial color="#d8c9a3" roughness={0.9} />
        </mesh>
        <ContactShadows position={[0, 0.002, 0]} scale={4} blur={2.4} opacity={0.45} />
        <CreatureActor key={id} speciesId={id} position={ORIGIN} side="player" />
        <OrbitControls makeDefault target={[0, 0.6, 0]} />
        <Frame id={id} />
        {import.meta.env.DEV && <Stepper id={id} />}
      </Canvas>
      <div style={{ position: 'absolute', top: 8, left: 8, display: 'flex', flexWrap: 'wrap', gap: 4, maxWidth: 520 }}>
        {ids.map((s) => (
          <button key={s} onClick={() => setId(s)} style={{ padding: '3px 8px', fontWeight: s === id ? 700 : 400 }}>
            {s}
          </button>
        ))}
      </div>
      <div style={{ position: 'absolute', bottom: 8, left: 8, display: 'flex', gap: 4 }}>
        {ANIMS.map((a) => (
          <button key={a} onClick={() => useFx.getState().anim('player', a)} style={{ padding: '3px 8px' }}>
            {a}
          </button>
        ))}
      </div>
    </div>
  );
}
