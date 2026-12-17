import { Suspense, useRef } from 'react';
import { advance, Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, Sky } from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { STARTERS } from '../data/species';
import { Nameplate } from '../hud/Nameplate';
import { useBattle } from '../store/battleStore';
import { evoState } from '../store/fxStore';
import { useGame } from '../store/gameStore';
import { useParty } from '../store/partyStore';
import { CameraRig } from './CameraRig';
import { CreatureActor } from './CreatureModel';
import { EvolutionCutscene } from './EvolutionCutscene';
import { Fireworks } from './Fireworks';
import { CENTER_POS, ENEMY_POS, PLAYER_POS } from './positions';
import { Terrain } from './Terrain';
import { VFXManager } from './VFXManager';
import { Atmos, BattleBackdrop } from '../world/scene/FieldBackdrop';
import { WorldScene } from '../world/scene/WorldScene';
import { DUSK, seasonal } from '../season'; // season: winter colours below
import { SeasonSky, StageDecorations } from '../season/Decorations'; // season

const FRONT = new THREE.Vector3(0, 0, 10);

if (import.meta.env.DEV) {
  // Dev/test hook: step the render loop by hand (rAF stops while the page is hidden).
  (window as unknown as { __step: (n: number, ms?: number) => void }).__step = (n, ms = 33) => {
    for (let i = 0; i < n; i++) {
      const until = performance.now() + ms;
      while (performance.now() < until) {
        /* busy-wait so each frame sees a real delta */
      }
      advance(performance.now());
    }
  };
}
const TITLE_SPOTS = [new THREE.Vector3(-2.6, 0.01, 0.4), new THREE.Vector3(0, 0.01, -0.6), new THREE.Vector3(2.6, 0.01, 0.4)];
const STARTER_SPOTS = [new THREE.Vector3(-1.7, 0.01, 0), new THREE.Vector3(0, 0.01, 0), new THREE.Vector3(1.7, 0.01, 0)];

function BattleActors() {
  const player = useBattle((s) => s.player);
  const enemy = useBattle((s) => s.enemy);
  const fainted = useBattle((s) => s.fainted);
  const evo = useBattle((s) => s.evo);
  const phase = useBattle((s) => s.phase);
  return (
    <group>
      {player && (
        <CreatureActor
          speciesId={player.speciesId}
          position={PLAYER_POS}
          lookAt={ENEMY_POS}
          side="player"
          hidden={fainted.player}
          evo={evo}
        />
      )}
      {enemy && (
        <CreatureActor
          speciesId={enemy.speciesId}
          position={ENEMY_POS}
          lookAt={PLAYER_POS}
          side="enemy"
          hidden={fainted.enemy || phase === 'evolve'}
          nameplate={<Nameplate side="enemy" />}
          seed={3}
        />
      )}
    </group>
  );
}

function SceneContent() {
  const screen = useGame((s) => s.screen);
  const focus = useGame((s) => s.starterFocus);
  const mon = useParty((s) => s.mon);
  switch (screen) {
    case 'title':
      return (
        <group>
          {['infernox', 'tsunamaw', 'verdantusk'].map((id, i) => (
            <CreatureActor key={id} speciesId={id} position={TITLE_SPOTS[i]} lookAt={FRONT} seed={i} />
          ))}
        </group>
      );
    case 'intro':
      return (
        <group>
          {STARTERS.map((id, i) => (
            <CreatureActor key={id} speciesId={id} position={STARTER_SPOTS[i]} lookAt={FRONT} hop={focus === i} seed={i} />
          ))}
        </group>
      );
    case 'battle':
      return <BattleActors />;
    case 'hub':
    case 'champion':
      return mon ? <CreatureActor speciesId={mon.speciesId} position={CENTER_POS} spin={false} lookAt={FRONT} side="player" /> : null;
    case 'world':
      return null;
  }
}

function BloomDriver({ bloomRef }: { bloomRef: React.RefObject<{ intensity: number } | null> }) {
  useFrame(() => {
    if (bloomRef.current) bloomRef.current.intensity = 0.45 + evoState.bloom;
  });
  return null;
}

/** The original stadium lighting, sky and environment. */
function StadiumStage() {
  return (
    <>
    <Atmos bg={seasonal('#9cc6ec', '#b4cbe4', DUSK)} fog={seasonal('#c4dcef', '#d0dcea', DUSK)} near={38} far={120} />
    <SeasonSky> {/* season */}
      <Sky distance={450} sunPosition={[60, 38, 30]} turbidity={5} rayleigh={1.1} mieCoefficient={0.004} mieDirectionalG={0.85} />
    </SeasonSky>
    <hemisphereLight args={['#d6ecff', seasonal('#4a6a35', '#7f93ad'), seasonal(0.55, 0.45, 0.3)]} />
    <directionalLight
      position={[10, 16, 7]}
      intensity={seasonal(2.6, 1.8, 1.4)}
      color={seasonal('#fff4e0', '#ffdcb4', '#ffb98c')}
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-camera-left={-14}
      shadow-camera-right={14}
      shadow-camera-top={14}
      shadow-camera-bottom={-14}
      shadow-camera-near={1}
      shadow-camera-far={50}
      shadow-bias={-0.0004}
      shadow-normalBias={0.03}
    />
    <Environment resolution={128} frames={1}>
      <Lightformer intensity={1.6} color="#cfe6ff" position={[0, 8, 0]} rotation-x={Math.PI / 2} scale={[20, 20, 1]} />
      <Lightformer intensity={1.2} color="#ffe2b8" position={[10, 3, 5]} rotation-y={-Math.PI / 2} scale={[10, 4, 1]} />
      <Lightformer intensity={0.6} color={seasonal('#7fae5c', '#9fb0c8')} position={[0, -4, 0]} rotation-x={-Math.PI / 2} scale={[20, 20, 1]} />
      <Lightformer intensity={0.8} color="#b8d4ff" position={[-10, 3, -5]} rotation-y={Math.PI / 2} scale={[10, 4, 1]} />
    </Environment>
    </>
  );
}

type Stage = string; // 'stadium' | 'world' | a battle backdrop key

export function ArenaScene() {
  const bloom = useRef<{ intensity: number } | null>(null);
  const screen = useGame((s) => s.screen);
  const backdrop = useBattle((s) => s.backdrop);
  const stage: Stage = screen === 'world' ? 'world' : screen === 'battle' && backdrop !== 'stadium' ? backdrop : 'stadium';
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      camera={{ fov: 45, near: 0.1, far: 600, position: [11, 5, 0] }}
      className="arena-canvas"
    >
      {stage === 'stadium' && <StadiumStage />}
      {stage !== 'stadium' && stage !== 'world' && <BattleBackdrop id={stage} />}

      <Suspense fallback={null}>
        {stage === 'world' ? (
          <WorldScene />
        ) : (
          <>
            {stage === 'stadium' && <Terrain />}
            <StageDecorations stage={stage} screen={screen} /> {/* season */}
            <SceneContent />
            <VFXManager />
            <EvolutionCutscene />
            {screen === 'champion' && <Fireworks />}
          </>
        )}
      </Suspense>
      {stage !== 'world' && <ContactShadows position={[0, stage === 'stadium' ? 0.17 : 0.02, 0]} scale={18} far={3} blur={2.4} opacity={0.45} resolution={512} />}

      <CameraRig />
      <EffectComposer multisampling={0}>
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        <Bloom ref={bloom as any} intensity={0.45} luminanceThreshold={0.9} luminanceSmoothing={0.2} mipmapBlur />
        <Vignette eskil={false} offset={0.2} darkness={0.55} />
      </EffectComposer>
      <BloomDriver bloomRef={bloom} />
    </Canvas>
  );
}
