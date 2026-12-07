// NPCs (behaviours, facing the player, trainer line-of-sight challenges, name tags, quest markers) and wild
// creatures driven by the encounter director.
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { sfx } from '../../audio/soundEngine';
import { CreatureActor } from '../../scene/CreatureModel';
import { exploreBlocked, useExplore } from '../../store/exploreStore';
import { useWorld } from '../../store/worldStore';
import { directorFor, startWildBattle, talkTo, worldClock } from '../actions';
import { collisionFor } from '../collision';
import { interiorOf, npcsIn } from '../areas';
import type { AreaId, NpcDef, V2 } from '../types';
import { groundY } from './Player';
import { Humanoid, type Motion } from './Humanoid';
import { labelTexture } from './labels';
import { npcLive, player } from './runtime';

const SIGHT_COOLDOWN = 20000;
const lastSight = new Map<string, number>();

function angleLerp(a: number, b: number, k: number) {
  let d = b - a;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  return a + d * k;
}

const Npc = memo(function Npc({ npc, area }: { npc: NpcDef; area: AreaId }) {
  const group = useRef<THREE.Group>(null);
  const tag = useRef<THREE.Sprite>(null);
  const alertRef = useRef<THREE.Sprite>(null);
  const motion = useRef<Motion>({ speed: 0, sit: npc.behaviour.kind === 'sit' });
  const st = useRef({ target: npc.pos as V2, wait: Math.random() * 3, leg: 0 });
  const talked = useWorld((s) => s.talked.includes(npc.id));
  const defeated = useWorld((s) => s.defeatedTrainers.includes(npc.id));
  const live = useMemo(() => {
    const b = npc.behaviour;
    const face = b.kind === 'idle' || b.kind === 'sit' ? (b.face ?? 0) : 0;
    const l = { x: npc.pos[0], z: npc.pos[1], y: groundY(area, npc.pos[0], npc.pos[1]), facing: face, talkingUntil: 0, alert: 0 };
    npcLive.set(npc.id, l);
    return l;
  }, [npc, area]);
  useEffect(() => () => void npcLive.delete(npc.id), [npc.id]);
  const tagTex = useMemo(() => labelTexture(npc.name, { bg: 'rgba(20,28,40,0.72)', fg: npc.team ? '#ffd27a' : '#ffffff', w: 384, h: 84 }), [npc]);
  const markTex = useMemo(() => labelTexture('!', { fg: '#ffd23a', font: 'bold 110px system-ui', w: 128, h: 128 }), []);
  const alertTex = useMemo(() => labelTexture('!', { fg: '#ff4a3a', font: 'bold 120px system-ui', w: 128, h: 128 }), []);
  const scale = npc.look.scale ?? 1;
  const baseFace = live.facing;

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const ex = useExplore.getState();
    const talking = ex.dialogue?.speaker === npc.name;
    const dpx = player.x - live.x, dpz = player.z - live.z;
    const dp = Math.hypot(dpx, dpz);
    const b = npc.behaviour;
    let speed = 0;
    if (talking || performance.now() < live.alert) {
      live.facing = angleLerp(live.facing, Math.atan2(dpx, dpz), Math.min(1, dt * 8));
    } else if (b.kind === 'wander' || b.kind === 'patrol') {
      const s = st.current;
      if (s.wait > 0) s.wait -= dt;
      else {
        const dx = s.target[0] - live.x, dz = s.target[1] - live.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.25 || dp < 1.4) {
          if (d < 0.25) {
            s.wait = b.kind === 'wander' ? 1 + Math.random() * 3 : 1.5;
            if (b.kind === 'wander') {
              const a = Math.random() * Math.PI * 2, r = Math.random() * b.radius;
              const t: V2 = [npc.pos[0] + Math.cos(a) * r, npc.pos[1] + Math.sin(a) * r];
              if (!collisionFor(area).blocked(t[0], t[1], 0.4)) s.target = t;
            } else {
              s.leg = (s.leg + 1) % b.points.length;
              s.target = b.points[s.leg];
            }
          }
        } else {
          const sp = b.speed ?? 1.2;
          const step = Math.min(d, sp * dt);
          const [nx, nz] = collisionFor(area).move(live.x, live.z, (dx / d) * step, (dz / d) * step, 0.35);
          if (Math.hypot(nx - live.x, nz - live.z) < step * 0.2) s.target = [live.x, live.z];
          live.x = nx;
          live.z = nz;
          speed = sp;
          live.facing = angleLerp(live.facing, Math.atan2(dx, dz), Math.min(1, dt * 6));
        }
      }
    } else if (dp < 3.2) {
      // idle NPCs glance at a nearby player
      live.facing = angleLerp(live.facing, Math.atan2(dpx, dpz), Math.min(1, dt * 3));
    } else live.facing = angleLerp(live.facing, baseFace, Math.min(1, dt * 2));

    live.y = groundY(area, live.x, live.z);
    motion.current.speed = speed;
    motion.current.wave = talking ? 0.35 + Math.sin(performance.now() / 260) * 0.12 : 0;
    if (group.current) {
      group.current.position.set(live.x, live.y, live.z);
      group.current.rotation.y = live.facing;
    }
    if (tag.current) {
      tag.current.visible = dp < 14;
    }

    // trainer line of sight: walks into view → "!" → challenge
    const t = npc.team;
    if (t?.sight && !defeated && !exploreBlocked() && dp < t.sight) {
      const ahead = (Math.sin(live.facing) * dpx + Math.cos(live.facing) * dpz) / Math.max(dp, 1e-3);
      const now = performance.now();
      if ((ahead > 0.35 || dp < 3) && now - (lastSight.get(npc.id) ?? -1e9) > SIGHT_COOLDOWN) {
        lastSight.set(npc.id, now);
        live.alert = now + 900;
        sfx.alert();
        setTimeout(() => {
          if (!exploreBlocked()) talkTo(npc);
        }, 750);
      }
    }
    if (alertRef.current) alertRef.current.visible = performance.now() < live.alert;
  });

  const top = 2.05 * scale;
  return (
    <group ref={group}>
      <Humanoid look={npc.look} motion={motion} />
      <sprite ref={tag} position={[0, top + 0.35, 0]} scale={[1.6, 0.35, 1]}>
        <spriteMaterial map={tagTex} transparent depthWrite={false} />
      </sprite>
      {!talked && npc.role !== 'trainer' && (
        <sprite position={[0, top + 0.85, 0]} scale={[0.6, 0.6, 1]}>
          <spriteMaterial map={markTex} transparent depthWrite={false} />
        </sprite>
      )}
      {npc.team && !defeated && !interiorOf(npc.area) && (
        <mesh position={[0, top + 0.78, 0]}>
          <octahedronGeometry args={[0.14, 0]} />
          <meshStandardMaterial color="#ff6a4a" emissive="#ff3a2a" emissiveIntensity={0.6} />
        </mesh>
      )}
      <sprite ref={alertRef} position={[0, top + 0.95, 0]} scale={[0.9, 0.9, 1]} visible={false}>
        <spriteMaterial map={alertTex} transparent depthWrite={false} />
      </sprite>
    </group>
  );
});

export function Npcs({ area }: { area: AreaId }) {
  return (
    <group>
      {npcsIn(area)
        .map((n) => (
          <Npc key={n.id} npc={n} area={area} />
        ))}
    </group>
  );
}

// ------------------------------------------------------------------ wild creatures

interface WildView {
  pos: THREE.Vector3;
  look: THREE.Vector3;
}

function Sparkle({ view }: { view: WildView }) {
  const ref = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const p = new Float32Array(14 * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(() => {
    const a = geo.attributes.position as THREE.BufferAttribute;
    const t = performance.now() / 1000;
    for (let i = 0; i < 14; i++) {
      const ang = t * 1.4 + (i / 14) * Math.PI * 2;
      const r = 0.8 + Math.sin(t * 2 + i) * 0.2;
      a.setXYZ(i, view.pos.x + Math.cos(ang) * r, view.pos.y + 0.3 + ((t * 0.6 + i / 14) % 1) * 1.6, view.pos.z + Math.sin(ang) * r);
    }
    a.needsUpdate = true;
  });
  return (
    <points ref={ref} geometry={geo} frustumCulled={false}>
      <pointsMaterial color="#fff2a0" size={0.16} transparent opacity={0.95} depthWrite={false} />
    </points>
  );
}

export function WildCreatures({ area }: { area: AreaId }) {
  const director = directorFor(area);
  const walkable = useMemo(() => (x: number, z: number) => !collisionFor(area).blocked(x, z, 0.5), [area]);
  const views = useRef(new Map<number, WildView>());
  const [list, setList] = useState<{ uid: number; species: string; rare: boolean }[]>([]);
  const acc = useRef(0);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    worldClock.t += dt;
    const p: V2 = [player.x, player.z];
    acc.current += dt;
    if (acc.current > 0.5) {
      acc.current = 0;
      director.update(worldClock.t, p, walkable);
    }
    const blocked = exploreBlocked();
    const touched = blocked ? null : director.step(dt, worldClock.t, p, walkable);
    // sync React list with the director
    const ids = director.spawns.map((s) => s.uid).join(',');
    if (ids !== list.map((s) => s.uid).join(',')) {
      setList(director.spawns.map((s) => ({ uid: s.uid, species: s.species, rare: s.rare })));
    }
    for (const s of director.spawns) {
      let v = views.current.get(s.uid);
      if (!v) views.current.set(s.uid, (v = { pos: new THREE.Vector3(), look: new THREE.Vector3() }));
      v.pos.set(s.x, groundY(area, s.x, s.z), s.z);
      v.look.set(s.x + Math.sin(s.heading), v.pos.y, s.z + Math.cos(s.heading));
    }
    for (const uid of views.current.keys()) if (!director.spawns.some((s) => s.uid === uid)) views.current.delete(uid);
    if (touched) startWildBattle(touched);
  });

  return (
    <group>
      {list.map((s) => {
        let v = views.current.get(s.uid);
        if (!v) views.current.set(s.uid, (v = { pos: new THREE.Vector3(), look: new THREE.Vector3() }));
        return (
          <group key={s.uid}>
            <CreatureActor speciesId={s.species} position={v.pos} lookAt={v.look} seed={s.uid} />
            {s.rare && <Sparkle view={v} />}
          </group>
        );
      })}
    </group>
  );
}
