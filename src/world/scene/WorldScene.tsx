// The exploration scene. Only the current area is mounted: a region's outdoor layout or an interior, so
// leaving one disposes its resources. Outdoor areas take sky, light, colours and audio from their biome.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Sky } from '@react-three/drei';
import * as THREE from 'three';
import { ambience, music } from '../../audio/soundEngine';
import { useWorld } from '../../store/worldStore';
import { interiorOf, layoutFor, outdoorLayout } from '../areas';
import { groundFor } from '../terrain';
import type { AreaId, RegionLayout } from '../types';
import { Npcs, WildCreatures } from './Actors';
import { MeadowTerrain, MeadowWater, Pollen, ShaderClock, Vegetation } from './MeadowNature';
import { Atmos } from './FieldBackdrop';
import { Player } from './Player';
import { RegionCtx } from './regionContext';
import { player } from './runtime';
import { TrainingHall } from './TrainingHall';
import { Village } from './Village';
import { SeasonSky, WorldDecorations } from '../../season/Decorations'; // season

function Sun({ L }: { L: RegionLayout }) {
  const light = useRef<THREE.DirectionalLight>(null);
  const target = useRef(new THREE.Object3D());
  const waterAcc = useRef(0);
  const dir = useMemo(() => new THREE.Vector3(...L.biome.sun.dir).normalize(), [L]);
  const G = groundFor(L);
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
    l.position.set(x + dir.x * 50, player.y + dir.y * 50, z + dir.z * 50);
    waterAcc.current += dt;
    if (waterAcc.current > 0.3 && L.biome.ambience.water) {
      waterAcc.current = 0;
      const d = Math.min(G.river(player.x, player.z) - L.river.width / 2, ...L.ponds.map((p) => Math.hypot(player.x - p.center[0], player.z - p.center[1]) - p.radius));
      ambience.setWater(1 - Math.max(0, d) / 22);
    }
  });
  return (
    <>
      <directionalLight
        ref={light}
        intensity={L.biome.sun.intensity}
        color={L.biome.sun.color}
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

/** Extra set pieces per region (landmarks that aren't generic props). New regions register theirs here. */
export const REGION_EXTRAS: Record<string, () => React.JSX.Element> = {};

function Outdoor({ L }: { L: RegionLayout }) {
  const b = L.biome;
  const d = b.sun.dir;
  const Extras = REGION_EXTRAS[L.region];
  return (
    <RegionCtx.Provider value={L}>
      <group>
        <Atmos bg={b.sky.bg} fog={b.sky.fog} near={b.sky.fogNear} far={b.sky.fogFar} />
        <SeasonSky> {/* season */}
          <Sky distance={450} sunPosition={[d[0] * 100, d[1] * 100, d[2] * 100]} turbidity={b.sky.turbidity} rayleigh={b.sky.rayleigh} mieCoefficient={0.004} mieDirectionalG={0.85} />
        </SeasonSky>
        <hemisphereLight args={[b.sky.hemiSky, b.sky.hemiGround, b.sky.hemi]} />
        <Sun L={L} />
        <MeadowTerrain />
        <MeadowWater />
        <Vegetation />
        <Village />
        {Extras && <Extras />}
        <WorldDecorations /> {/* season */}
        <Npcs area={L.area} />
        <WildCreatures area={L.area} />
        <Pollen />
      </group>
    </RegionCtx.Provider>
  );
}

/** Interior scenes by id. */
export const INTERIOR_SCENES: Record<string, () => React.JSX.Element> = {
  training: TrainingHall,
};

/** Music per key (biome `music`, interior `music`). */
const MUSIC: Record<string, () => void> = {
  meadow: () => music.meadow(),
  training: () => music.training(),
  winter: () => music.winter(), // season
};

function AreaAudio({ area }: { area: AreaId }) {
  useEffect(() => {
    const inside = interiorOf(area);
    const L = layoutFor(area);
    const key = inside ? inside.music : L.biome.music;
    (MUSIC[key] ?? MUSIC.meadow)();
    ambience.start(!inside && L.biome.ambience.water);
    return () => ambience.stop();
  }, [area]);
  return null;
}

export function WorldScene() {
  const area = useWorld((s) => s.area);
  const outdoor = outdoorLayout(area);
  const Interior = INTERIOR_SCENES[area];
  return (
    <group>
      <ShaderClock />
      <AreaAudio area={area} />
      {outdoor ? (
        <Outdoor key={area} L={outdoor} />
      ) : (
        <group key={area}>
          {Interior && <Interior />}
          <Npcs area={area} />
        </group>
      )}
      <Player key={`player-${area}`} area={area} />
    </group>
  );
}
