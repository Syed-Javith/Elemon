// The exploration scene. Only the current area is mounted: the outdoor meadow or the Training Center
// interior, so leaving one disposes its resources.
import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Sky } from '@react-three/drei';
import * as THREE from 'three';
import { ambience, music } from '../../audio/soundEngine';
import { useWorld } from '../../store/worldStore';
import { MEADOW } from '../meadow';
import { groundFor } from '../terrain';
import type { AreaId } from '../types';
import { Npcs, WildCreatures } from './Actors';
import { MeadowTerrain, MeadowWater, Pollen, ShaderClock, Vegetation } from './MeadowNature';
import { Atmos } from './FieldBackdrop';
import { Player } from './Player';
import { player } from './runtime';
import { TrainingHall } from './TrainingHall';
import { Village } from './Village';

const G = groundFor(MEADOW);
const SUN_DIR = new THREE.Vector3(0.55, 0.75, 0.35).normalize();

function Sun() {
  const light = useRef<THREE.DirectionalLight>(null);
  const target = useRef(new THREE.Object3D());
  const waterAcc = useRef(0);
  useEffect(() => {
    if (light.current) light.current.target = target.current;
  }, []);
  useFrame((_, dt) => {
    const l = light.current;
    if (!l) return;
    // the shadow box follows the player, snapped to texels to avoid shimmering
    const snap = 0.5;
    const x = Math.round(player.x / snap) * snap, z = Math.round(player.z / snap) * snap;
    target.current.position.set(x, player.y, z);
    target.current.updateMatrixWorld();
    l.position.set(x + SUN_DIR.x * 50, player.y + SUN_DIR.y * 50, z + SUN_DIR.z * 50);
    waterAcc.current += dt;
    if (waterAcc.current > 0.3) {
      waterAcc.current = 0;
      const d = Math.min(G.river(player.x, player.z) - MEADOW.river.width / 2, ...MEADOW.ponds.map((p) => Math.hypot(player.x - p.center[0], player.z - p.center[1]) - p.radius));
      ambience.setWater(1 - Math.max(0, d) / 22);
    }
  });
  return (
    <>
      <directionalLight
        ref={light}
        intensity={2.5}
        color="#fff2dc"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-32}
        shadow-camera-right={32}
        shadow-camera-top={32}
        shadow-camera-bottom={-32}
        shadow-camera-near={5}
        shadow-camera-far={120}
        shadow-bias={-0.0006}
        shadow-normalBias={0.04}
      />
      <primitive object={target.current} />
    </>
  );
}

function Meadow() {
  return (
    <group>
      <Atmos bg="#a8d0f0" fog="#cfe2ef" near={55} far={175} />
      <Sky distance={450} sunPosition={[SUN_DIR.x * 100, SUN_DIR.y * 100, SUN_DIR.z * 100]} turbidity={4.5} rayleigh={1} mieCoefficient={0.004} mieDirectionalG={0.85} />
      <hemisphereLight args={['#dceeff', '#5a7a3a', 0.75]} />
      <Sun />
      <MeadowTerrain />
      <MeadowWater />
      <Vegetation />
      <Village />
      <Npcs area="meadow" />
      <WildCreatures />
      <Pollen />
    </group>
  );
}

function AreaAudio({ area }: { area: AreaId }) {
  useEffect(() => {
    if (area === 'meadow') music.meadow();
    else music.training();
    ambience.start(area === 'meadow');
    return () => ambience.stop();
  }, [area]);
  return null;
}

export function WorldScene() {
  const area = useWorld((s) => s.area);
  return (
    <group>
      <ShaderClock />
      <AreaAudio area={area} />
      {area === 'meadow' ? (
        <Meadow key="meadow" />
      ) : (
        <group key="training">
          <TrainingHall />
          <Npcs area="training" />
        </group>
      )}
      <Player key={`player-${area}`} area={area} />
    </group>
  );
}
