import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import gsap from 'gsap';
import * as THREE from 'three';
import { speciesHeight } from '../data/species';
import { setListener } from '../audio/soundEngine';
import { cameraFx, gameClock, useCamera, type Shot } from '../store/cameraStore';
import { useBattle } from '../store/battleStore';
import { useParty } from '../store/partyStore';
import { useGame } from '../store/gameStore';
import { BATTLE_DIR, BATTLE_RIGHT, ENEMY_POS, PLAYER_POS } from './positions';

const ORBIT_SHOTS: Shot[] = ['title', 'hub', 'evo', 'champion', 'starters'];

interface Pose {
  pos: THREE.Vector3;
  look: THREE.Vector3;
}

function heights() {
  const b = useBattle.getState();
  const partyMon = useParty.getState().mon;
  const hp = b.player ? speciesHeight(b.player.speciesId) : partyMon ? speciesHeight(partyMon.speciesId) : 1.2;
  const he = b.enemy ? speciesHeight(b.enemy.speciesId) : 1.2;
  return { hp, he };
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Static (tweened) shot poses. */
function staticPose(shot: Shot): Pose {
  const { hp, he } = heights();
  const dir = BATTLE_DIR;
  const right = BATTLE_RIGHT;
  switch (shot) {
    case 'intro':
      return {
        pos: ENEMY_POS.clone().addScaledVector(dir, -4.2).addScaledVector(right, 2.2).add(v(0, 1.0 + he * 0.4, 0)),
        look: ENEMY_POS.clone().add(v(0, he * 0.5, 0)),
      };
    case 'wide':
      return { pos: v(7.2, 4.6, 8.8), look: v(0, 0.9, 0) };
    case 'overShoulder':
      return {
        pos: PLAYER_POS.clone().addScaledVector(dir, -2.6 - hp * 0.6).addScaledVector(right, 1.5).add(v(0, 1.2 + hp * 0.75, 0)),
        look: ENEMY_POS.clone().addScaledVector(right, -0.6).add(v(0, he * 0.45, 0)),
      };
    case 'actionPlayer':
    case 'actionEnemy': {
      const a = shot === 'actionPlayer' ? PLAYER_POS : ENEMY_POS;
      const t = shot === 'actionPlayer' ? ENEMY_POS : PLAYER_POS;
      const ha = shot === 'actionPlayer' ? hp : he;
      const fwd = t.clone().sub(a).setY(0).normalize();
      const side = new THREE.Vector3(-fwd.z, 0, fwd.x);
      // keep the camera on the audience side (positive "right")
      if (side.dot(BATTLE_RIGHT) < 0) side.multiplyScalar(-1);
      return {
        pos: a.clone().addScaledVector(side, 3.0 + ha * 0.6).addScaledVector(fwd, -1.6).add(v(0, 0.9 + ha * 0.5, 0)),
        look: a.clone().lerp(t, 0.45).add(v(0, 0.8, 0)),
      };
    }
    case 'impactPlayer':
    case 'impactEnemy': {
      const tPos = shot === 'impactEnemy' ? ENEMY_POS : PLAYER_POS;
      const from = shot === 'impactEnemy' ? PLAYER_POS : ENEMY_POS;
      const ht = shot === 'impactEnemy' ? he : hp;
      const fwd = tPos.clone().sub(from).setY(0).normalize();
      const side = new THREE.Vector3(-fwd.z, 0, fwd.x);
      if (side.dot(BATTLE_RIGHT) < 0) side.multiplyScalar(-1);
      return {
        pos: tPos.clone().addScaledVector(fwd, -(2.6 + ht * 1.1)).addScaledVector(side, 1.5 + ht * 0.4).add(v(0, 0.6 + ht * 0.6, 0)),
        look: tPos.clone().add(v(0, ht * 0.5, 0)),
      };
    }
    default:
      return { pos: v(7, 4.5, 9), look: v(0, 1, 0) };
  }
}

/** Continuously moving orbit poses, evaluated every frame. */
function orbitPose(shot: Shot, t: number, out: Pose) {
  const { hp } = heights();
  switch (shot) {
    case 'title': {
      const a = t * 0.08;
      out.pos.set(Math.cos(a) * 11, 4.2 + Math.sin(t * 0.3) * 0.6, Math.sin(a) * 11);
      out.look.set(0, 1.2, 0);
      break;
    }
    case 'starters': {
      out.pos.set(Math.sin(t * 0.25) * 0.8, 2.0, 6.2);
      out.look.set(0, 0.7, 0);
      break;
    }
    case 'hub':
    case 'champion': {
      const a = t * (shot === 'champion' ? 0.25 : 0.15);
      const r = 3.6 + hp * 1.6;
      out.pos.set(Math.sin(a) * r, 1.1 + hp * 0.7, Math.cos(a) * r);
      out.look.set(0, hp * 0.55, 0);
      break;
    }
    case 'evo': {
      const base = Math.atan2(BATTLE_DIR.x, BATTLE_DIR.z);
      const a = base + Math.sin(t * 0.35) * 0.6;
      const r = 2.6 + hp * 1.3;
      out.pos.set(PLAYER_POS.x + Math.sin(a) * r, 0.8 + hp * 0.6, PLAYER_POS.z + Math.cos(a) * r);
      out.look.set(PLAYER_POS.x, PLAYER_POS.y + hp * 0.55, PLAYER_POS.z);
      break;
    }
  }
}

const SHOT_DURATION: Partial<Record<Shot, number>> = {
  intro: 1.6,
  wide: 0.9,
  overShoulder: 0.9,
  actionPlayer: 0.45,
  actionEnemy: 0.45,
  impactPlayer: 0.35,
  impactEnemy: 0.35,
};

export function CameraRig() {
  const { camera } = useThree();
  const shot = useCamera((s) => s.shot);
  const cur = useRef<Pose>({ pos: v(11, 5, 0), look: v(0, 1, 0) });
  const target = useRef<Pose>({ pos: v(0, 0, 0), look: v(0, 0, 0) });
  const shakeOffset = useRef(new THREE.Vector3());

  useEffect(() => {
    if (ORBIT_SHOTS.includes(shot)) return;
    const p = staticPose(shot);
    const d = SHOT_DURATION[shot] ?? 0.8;
    gsap.killTweensOf(cur.current.pos);
    gsap.killTweensOf(cur.current.look);
    if (shot === 'intro') {
      // Sweep in from high above the enemy.
      cur.current.pos.copy(p.pos).add(v(3, 6, 4));
    }
    gsap.to(cur.current.pos, { x: p.pos.x, y: p.pos.y, z: p.pos.z, duration: d, ease: 'power3.inOut' });
    gsap.to(cur.current.look, { x: p.look.x, y: p.look.y, z: p.look.z, duration: d, ease: 'power3.inOut' });
  }, [shot]);

  const { scene } = useThree();
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __elemon: unknown }).__elemon = { camera, scene, cur: cur.current, gsap };
  }, [camera, scene]);

  useFrame((state, dt) => {
    const now = performance.now();
    if (now >= cameraFx.hitStopUntil) gameClock.t += Math.min(dt, 0.1);
    // exploration drives its own follow camera (world/scene/Player.tsx)
    if (useGame.getState().screen === 'world') return;

    if (ORBIT_SHOTS.includes(shot)) {
      orbitPose(shot, state.clock.elapsedTime, target.current);
      const k = 1 - Math.exp(-dt * 2.5);
      cur.current.pos.lerp(target.current.pos, k);
      cur.current.look.lerp(target.current.look, k);
    }

    // Trauma-based shake.
    cameraFx.trauma = Math.max(0, cameraFx.trauma - dt * 1.6);
    const tr = cameraFx.trauma * cameraFx.trauma;
    const t = state.clock.elapsedTime * 40;
    shakeOffset.current.set(Math.sin(t * 1.1) * 0.3 * tr, Math.sin(t * 1.7 + 2) * 0.22 * tr, Math.sin(t * 0.9 + 4) * 0.3 * tr);

    camera.position.copy(cur.current.pos).add(shakeOffset.current);
    camera.lookAt(cur.current.look);
    camera.rotateZ(Math.sin(t * 0.7) * 0.03 * tr);
    setListener(camera);
  });

  return null;
}
