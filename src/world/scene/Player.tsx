// Third-person player: keyboard movement relative to the camera with acceleration, terrain following,
// collision, a smooth orbit camera (drag to rotate, wheel to zoom), the partner creature following behind,
// interaction targeting and location discovery.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { setListener, sfx } from '../../audio/soundEngine';
import { exploreBlocked, useExplore } from '../../store/exploreStore';
import { useParty } from '../../store/partyStore';
import { useWorld } from '../../store/worldStore';
import { CreatureActor } from '../../scene/CreatureModel';
import { discoverLocation, runAction, talkTo } from '../actions';
import { collisionFor } from '../collision';
import { interiorOf, layoutFor, npcsIn } from '../areas';
import { groundFor } from '../terrain';
import type { AreaId } from '../types';
import { Humanoid, PLAYER_LOOK, type Motion } from './Humanoid';
import { seasonalLook } from '../../season'; // season
import { giftOpened } from '../../season/gifts'; // season
import { interact, keys, npcLive, orbit, player, teleport } from './runtime';

const LOOK = seasonalLook(PLAYER_LOOK); // season
const RADIUS = 0.38;
const WALK = 4.3, RUN = 7.6, ACCEL = 11, DECEL = 14;

export function groundY(area: AreaId, x: number, z: number) {
  if (interiorOf(area)) return 0;
  const G = groundFor(layoutFor(area));
  const h = G.height(x, z);
  return G.onBridge(x, z) ? Math.max(h, 0.42) : h;
}

const MOVE_KEYS: Record<string, [number, number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};

export function Player({ area }: { area: AreaId }) {
  const group = useRef<THREE.Group>(null);
  const motion = useRef<Motion>({ speed: 0 });
  const vel = useRef(new THREE.Vector2());
  const camPos = useRef(new THREE.Vector3());
  const camLook = useRef(new THREE.Vector3());
  const lastTeleport = useRef(-1);
  const stepAcc = useRef(0);
  const discoverAcc = useRef(0);
  const saveAcc = useRef(0);
  const mon = useParty((s) => s.mon);
  const partnerPos = useMemo(() => new THREE.Vector3(), []);
  const partnerLook = useMemo(() => new THREE.Vector3(), []);
  const { camera, gl } = useThree();

  // place the player from the save
  useEffect(() => {
    const w = useWorld.getState();
    player.x = w.pos[0];
    player.z = w.pos[1];
    player.facing = w.facing;
    player.y = groundY(area, player.x, player.z);
    orbit.yaw = w.facing + Math.PI;
    lastTeleport.current = -1;
    partnerPos.set(player.x - Math.sin(player.facing) * 1.6, player.y, player.z - Math.cos(player.facing) * 1.6);
    vel.current.set(0, 0);
    teleport.n++;
  }, [area, partnerPos]);

  // keep in sync with teleports from fast travel (same area)
  useEffect(
    () =>
      useWorld.subscribe((s, prev) => {
        if (s.pos !== prev.pos && s.area === area && (Math.abs(s.pos[0] - player.x) > 3 || Math.abs(s.pos[1] - player.z) > 3)) {
          player.x = s.pos[0];
          player.z = s.pos[1];
          player.facing = s.facing;
          player.y = groundY(area, player.x, player.z);
          partnerPos.set(player.x, player.y, player.z + 1.5);
          teleport.n++;
        }
      }),
    [area, partnerPos],
  );

  // input: keys, mouse-drag orbit, wheel zoom
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code in MOVE_KEYS || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyQ' || e.code === 'KeyR') keys.add(e.code);
      if (e.code.startsWith('Arrow')) e.preventDefault();
    };
    const up = (e: KeyboardEvent) => keys.delete(e.code);
    const blur = () => keys.clear();
    const el = gl.domElement;
    let lx = 0, ly = 0;
    const pd = (e: PointerEvent) => {
      orbit.dragging = true;
      lx = e.clientX;
      ly = e.clientY;
    };
    const pm = (e: PointerEvent) => {
      if (!orbit.dragging) return;
      orbit.yaw -= (e.clientX - lx) * 0.006;
      orbit.pitch = Math.max(0.08, Math.min(1.25, orbit.pitch + (e.clientY - ly) * 0.004));
      lx = e.clientX;
      ly = e.clientY;
    };
    const pu = () => (orbit.dragging = false);
    const wheel = (e: WheelEvent) => {
      orbit.dist = Math.max(3, Math.min(14, orbit.dist * (1 + Math.sign(e.deltaY) * 0.1)));
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    el.addEventListener('pointerdown', pd);
    window.addEventListener('pointermove', pm);
    window.addEventListener('pointerup', pu);
    el.addEventListener('wheel', wheel, { passive: true });
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      el.removeEventListener('pointerdown', pd);
      window.removeEventListener('pointermove', pm);
      window.removeEventListener('pointerup', pu);
      el.removeEventListener('wheel', wheel);
      keys.clear();
    };
  }, [gl]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const col = collisionFor(area);
    const blocked = exploreBlocked();

    // ---- movement
    let ix = 0, iz = 0;
    if (!blocked) for (const k of keys) if (MOVE_KEYS[k]) {
      ix += MOVE_KEYS[k][0];
      iz += MOVE_KEYS[k][1];
    }
    if (!blocked && keys.has('KeyQ')) orbit.yaw += dt * 1.8;
    if (!blocked && keys.has('KeyR')) orbit.yaw -= dt * 1.8;
    const running = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const len = Math.hypot(ix, iz);
    const sy = Math.sin(orbit.yaw), cy = Math.cos(orbit.yaw);
    let tx = 0, tz = 0;
    if (len > 0) {
      const fx = -sy, fz = -cy; // camera forward on the ground
      const rx = cy, rz = -sy;
      const sp = running ? RUN : WALK;
      tx = ((fx * iz + rx * ix) / len) * sp;
      tz = ((fz * iz + rz * ix) / len) * sp;
    }
    const v = vel.current;
    const k = 1 - Math.exp(-dt * (len > 0 ? ACCEL : DECEL));
    v.x += (tx - v.x) * k;
    v.y += (tz - v.y) * k;
    if (Math.hypot(v.x, v.y) > 0.02) {
      let [nx, nz] = col.move(player.x, player.z, v.x * dt, v.y * dt, RADIUS);
      // NPCs move, so they aren't in the static collision grid: push out of them here
      for (const n of npcLive.values()) {
        const ox = nx - n.x, oz = nz - n.z, d = Math.hypot(ox, oz), min = RADIUS + 0.35;
        if (d < min && d > 1e-4 && !col.blocked(n.x + (ox / d) * min, n.z + (oz / d) * min, RADIUS)) {
          nx = n.x + (ox / d) * min;
          nz = n.z + (oz / d) * min;
        }
      }
      const moved = Math.hypot(nx - player.x, nz - player.z) / Math.max(dt, 1e-4);
      player.x = nx;
      player.z = nz;
      player.speed = moved;
      const want = Math.atan2(v.x, v.y);
      let da = want - player.facing;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      player.facing += da * Math.min(1, dt * 12);
    } else player.speed = 0;
    player.running = running && player.speed > 5;
    const gy = groundY(area, player.x, player.z);
    player.y += (gy - player.y) * Math.min(1, dt * 18);

    if (group.current) {
      group.current.position.set(player.x, player.y, player.z);
      group.current.rotation.y = player.facing;
    }
    motion.current.speed = player.speed;

    // footsteps
    stepAcc.current += player.speed * dt;
    if (stepAcc.current > (player.running ? 1.5 : 1.15)) {
      stepAcc.current = 0;
      const L = layoutFor(area);
      sfx.step(!interiorOf(area) && L.biome.step === 'grass' && groundFor(L).path(player.x, player.z) > 0 ? 'grass' : 'hard');
    }

    // ---- partner follows ~1.7 m behind
    // a little behind and to the side, so it doesn't block the follow camera's view
    const bx = player.x - Math.sin(player.facing) * 1.1 - Math.cos(player.facing) * 1.4;
    const bz = player.z - Math.cos(player.facing) * 1.1 + Math.sin(player.facing) * 1.4;
    const dx = bx - partnerPos.x, dz = bz - partnerPos.z;
    const dd = Math.hypot(dx, dz);
    if (dd > 0.35) {
      const step = Math.min(dd, (dd > 4 ? 9 : Math.max(player.speed, 2.5)) * dt * 1.05);
      // the partner slides around obstacles where it can, and passes through rather than getting stuck
      const [sx, sz] = col.move(partnerPos.x, partnerPos.z, (dx / dd) * step, (dz / dd) * step, 0.3);
      const stuck = Math.hypot(sx - partnerPos.x, sz - partnerPos.z) < step * 0.3;
      const [px, pz] = stuck ? [partnerPos.x + (dx / dd) * step, partnerPos.z + (dz / dd) * step] : [sx, sz];
      partnerPos.x = px;
      partnerPos.z = pz;
      partnerLook.set(px + dx, 0, pz + dz);
    } else partnerLook.set(player.x, 0, player.z);
    if (dd > 12) partnerPos.set(bx, 0, bz);
    partnerPos.y = groundY(area, partnerPos.x, partnerPos.z);

    // ---- camera
    const target = new THREE.Vector3(player.x, player.y + 1.45, player.z);
    const cp = Math.cos(orbit.pitch);
    const want = new THREE.Vector3(target.x + sy * cp * orbit.dist, target.y + Math.sin(orbit.pitch) * orbit.dist, target.z + cy * cp * orbit.dist);
    const inside = interiorOf(area);
    if (!inside) want.y = Math.max(want.y, groundY(area, want.x, want.z) + 0.6);
    else {
      want.x = Math.max(-inside.half[0] + 0.6, Math.min(inside.half[0] - 0.6, want.x));
      want.z = Math.max(-inside.half[1] + 0.6, Math.min(inside.half[1] - 0.6, want.z));
      want.y = Math.min(want.y, inside.ceiling);
    }
    if (lastTeleport.current !== teleport.n) {
      camPos.current.copy(want);
      camLook.current.copy(target);
      lastTeleport.current = teleport.n;
    }
    const kc = 1 - Math.exp(-dt * 9);
    camPos.current.lerp(want, kc);
    camLook.current.lerp(target, 1 - Math.exp(-dt * 14));
    camera.position.copy(camPos.current);
    camera.lookAt(camLook.current);
    setListener(camera);

    // ---- interaction target (nearest in range)
    let best: { d: number; label: string; run: () => void; id: string } | null = null;
    const here = layoutFor(area);
    for (const it of here.interactables) {
      if (it.area !== area || giftOpened(it.id)) continue; // season
      const d = Math.hypot(it.pos[0] - player.x, it.pos[1] - player.z);
      if (d < it.radius && (!best || d < best.d)) best = { d, label: it.label, run: () => runAction(it.action), id: it.id };
    }
    for (const n of npcsIn(area)) {
      const live = npcLive.get(n.id);
      const nx = live?.x ?? n.pos[0], nz = live?.z ?? n.pos[1];
      const d = Math.hypot(nx - player.x, nz - player.z);
      if (d < 2.3 && (!best || d < best.d + 0.4))
        best = {
          d, id: n.id, label: `Talk to ${n.name}`,
          run: () => {
            if (live) live.talkingUntil = performance.now() + 600000;
            talkTo(n);
          },
        };
    }
    interact.current = best && !blocked ? best.run : null;
    useExplore.getState().setPrompt(best && !blocked ? { id: best.id, label: best.label } : null);

    // ---- discovery + periodic save
    discoverAcc.current += dt;
    if (discoverAcc.current > 0.3 && !interiorOf(area)) {
      discoverAcc.current = 0;
      for (const l of here.locations) if (l.kind !== 'training' && Math.hypot(l.pos[0] - player.x, l.pos[1] - player.z) < l.radius) discoverLocation(l.id);
    }
    saveAcc.current += dt;
    if (saveAcc.current > 1 && useWorld.getState().area === area) {
      saveAcc.current = 0;
      useWorld.getState().setPos([player.x, player.z], player.facing);
    }
  });

  // save on unmount (entering a battle), but not after an area change already placed us elsewhere
  useEffect(
    () => () => {
      if (useWorld.getState().area === area) useWorld.getState().setPos([player.x, player.z], player.facing);
    },
    [area],
  );

  return (
    <>
      <group ref={group}>
        <Humanoid look={LOOK} motion={motion} />
      </group>
      {mon && <CreatureActor speciesId={mon.speciesId} position={partnerPos} lookAt={partnerLook} side="player" />}
    </>
  );
}
