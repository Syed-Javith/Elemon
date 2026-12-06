import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import gsap from 'gsap';
import * as THREE from 'three';
import { speciesHeight } from '../data/species';
import * as sound from '../audio/soundEngine';
import { useBattle } from '../store/battleStore';
import { shake } from '../store/cameraStore';
import { evoState } from '../store/fxStore';
import { PLAYER_POS } from './positions';
import { hash, SoftPoints, type ParticleOut } from './vfx/SoftPoints';

let timeline: gsap.core.Timeline | null = null;
let cancellable = false;

/** Called from the HUD (B / Esc / button) to stop the evolution. */
export function cancelEvolution() {
  if (!timeline || !cancellable) return;
  cancellable = false;
  timeline.kill();
  timeline = null;
  evoState.pulse = 0;
  evoState.showNew = false;
  sound.sfx.back();
  gsap.to(evoState, {
    glow: 0,
    swirl: 0,
    bloom: 0,
    duration: 0.7,
    onComplete: () => useBattle.getState().evoFinished(true),
  });
}

function start() {
  evoState.glow = 0;
  evoState.swirl = 0;
  evoState.pulse = 0;
  evoState.showNew = false;
  evoState.shock = -1;
  evoState.bloom = 0;
  cancellable = true;
  sound.sfx.evoHum(6.2);
  const tl = gsap.timeline({
    onComplete: () => {
      timeline = null;
      useBattle.getState().evoFinished(false);
    },
  });
  tl.to(evoState, { glow: 1, swirl: 1, bloom: 1.6, duration: 1.6, ease: 'power2.in' }, 0)
    .to(evoState, { pulse: 1, duration: 4.6, ease: 'power1.in' }, 1.6)
    .call(
      () => {
        cancellable = false;
        evoState.pulse = 1;
        evoState.showNew = true;
        evoState.shock = 0;
        shake(0.6);
        sound.sfx.evoBurst();
      },
      [],
      6.2,
    )
    .to(evoState, { shock: 1, duration: 1.1, ease: 'power2.out' }, 6.2)
    .to(evoState, { bloom: 3, duration: 0.15 }, 6.2)
    .call(() => sound.sfx.evoJingle(), [], 6.5)
    .to(evoState, { glow: 0, duration: 1.4, ease: 'power2.out' }, 6.4)
    .to(evoState, { swirl: 0, bloom: 0, duration: 1.2 }, 6.5)
    .to({}, { duration: 1.4 }, 7.6);
  timeline = tl;
}

export function EvolutionCutscene() {
  const started = useRef(false);
  const ring = useRef<THREE.Mesh>(null);
  const evo = useBattle((s) => s.evo);
  const h = evo ? speciesHeight(evo.from) : 1;

  useEffect(() => {
    if (!evo) {
      started.current = false;
    }
  }, [evo]);

  useEffect(
    () => () => {
      timeline?.kill();
      timeline = null;
    },
    [],
  );

  useFrame(({ clock }) => {
    if (evoState.active && evo && !started.current) {
      started.current = true;
      start();
    }
    // Accelerating old/new flicker during the pulse phase.
    if (evoState.active && evoState.pulse > 0 && evoState.pulse < 1) {
      const p = evoState.pulse;
      evoState.showNew = Math.sin(Math.PI * 2 * (p * 2.5 + p * p * p * 12)) > 0.2;
    }
    const r = ring.current;
    if (r) {
      const q = evoState.shock;
      r.visible = q >= 0 && q < 1;
      r.scale.setScalar(0.4 + Math.max(0, q) * 7);
      (r.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - q);
      r.rotation.z = clock.elapsedTime;
    }
  });

  const helix = (i: number, o: ParticleOut) => {
    if (!evoState.active || evoState.swirl <= 0.01) return;
    const t = performance.now() / 1000;
    const strand = i % 3;
    const u = (hash(i, 0) + t * (0.25 + hash(i, 1) * 0.2)) % 1;
    const a = u * Math.PI * 6 + strand * ((Math.PI * 2) / 3) + t * 2.5;
    const r = (1.3 - u * 0.7) * (0.6 + h * 0.35);
    o.x = PLAYER_POS.x + Math.cos(a) * r;
    o.y = PLAYER_POS.y + u * (h + 1.2);
    o.z = PLAYER_POS.z + Math.sin(a) * r;
    o.size = 0.12 + hash(i, 2) * 0.12;
    o.alpha = evoState.swirl * Math.sin(u * Math.PI);
  };

  const sparks = (i: number, o: ParticleOut) => {
    const q = evoState.shock;
    if (q < 0 || q >= 1) return;
    const th = hash(i, 1) * Math.PI * 2;
    const ph = Math.acos(hash(i, 2) * 2 - 1);
    const rr = (1 - Math.pow(1 - q, 3)) * (2 + hash(i, 3) * 2.5);
    o.x = PLAYER_POS.x + Math.sin(ph) * Math.cos(th) * rr;
    o.y = PLAYER_POS.y + h * 0.55 + Math.cos(ph) * rr * 0.7;
    o.z = PLAYER_POS.z + Math.sin(ph) * Math.sin(th) * rr;
    o.size = 0.2 * (1 - q * 0.5);
    o.alpha = 1 - q;
  };

  if (!evo) return null;
  return (
    <group>
      <SoftPoints count={180} color="#bfe9ff" core="#ffffff" update={helix} />
      <SoftPoints count={140} color="#fff2b0" core="#ffffff" update={sparks} />
      <mesh ref={ring} position={[PLAYER_POS.x, PLAYER_POS.y + 0.05, PLAYER_POS.z]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.85, 1, 64]} />
        <meshBasicMaterial color="#ffffff" transparent toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      <pointLight position={[PLAYER_POS.x, PLAYER_POS.y + h, PLAYER_POS.z]} color="#dff4ff" intensity={8} distance={7} />
    </group>
  );
}
