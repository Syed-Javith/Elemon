// Stylised trainer / NPC character built from primitives, with a procedural walk cycle and a seated pose.
import { memo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { NpcLook } from '../types';

export interface Motion {
  speed: number; // m/s
  sit?: boolean;
  wave?: number; // 0..1 arm raise (talking)
}

const mats = new Map<string, THREE.MeshStandardMaterial>();
function mat(color: string, rough = 0.75) {
  const k = `${color}|${rough}`;
  let m = mats.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough });
    mats.set(k, m);
  }
  return m;
}
const geo = {
  limb: new THREE.CapsuleGeometry(0.075, 0.36, 4, 10),
  arm: new THREE.CapsuleGeometry(0.06, 0.32, 4, 10),
  torso: new THREE.CapsuleGeometry(0.2, 0.32, 6, 14),
  head: new THREE.SphereGeometry(0.17, 20, 16),
  hair: new THREE.SphereGeometry(0.178, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
  eye: new THREE.SphereGeometry(0.022, 8, 6),
  nose: new THREE.SphereGeometry(0.025, 8, 6),
  hand: new THREE.SphereGeometry(0.06, 10, 8),
  shoe: new THREE.BoxGeometry(0.13, 0.08, 0.24),
  capTop: new THREE.SphereGeometry(0.185, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
  capBrim: new THREE.CylinderGeometry(0.12, 0.12, 0.025, 16, 1, false, -Math.PI / 2, Math.PI),
  wideBrim: new THREE.CylinderGeometry(0.34, 0.34, 0.025, 24),
  wideTop: new THREE.CylinderGeometry(0.15, 0.17, 0.16, 18),
  coat: new THREE.CylinderGeometry(0.235, 0.29, 0.62, 16, 1, true),
  // season: pointed winter hat with a fluffy brim
  winterCone: new THREE.ConeGeometry(0.175, 0.34, 18).translate(0, 0.17, 0),
  winterTip: new THREE.ConeGeometry(0.075, 0.2, 12).translate(0, 0.1, 0),
  winterBrim: new THREE.TorusGeometry(0.168, 0.042, 10, 24).rotateX(Math.PI / 2),
  winterPom: new THREE.SphereGeometry(0.055, 12, 10),
  bag: new THREE.BoxGeometry(0.28, 0.32, 0.14),
};
const eyeMat = new THREE.MeshStandardMaterial({ color: '#1a1410', roughness: 0.3 });

function HumanoidImpl({ look, motion }: { look: NpcLook; motion: React.RefObject<Motion> }) {
  const legL = useRef<THREE.Group>(null), legR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null), armR = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const phase = useRef(Math.random() * 10);
  const skin = mat(look.skin, 0.6), shirt = mat(look.shirt), pants = mat(look.pants), hair = mat(look.hair, 0.9);
  const shoe = mat('#3a2a22', 0.6);
  const hat = look.hat ? mat(look.hat.color, 0.7) : null;
  const coat = look.coat ? mat(look.coat, 0.8) : null;
  const bag = look.bag ? mat(look.bag, 0.8) : null;
  const s = look.scale ?? 1;

  useFrame((_, dt) => {
    const m = motion.current;
    if (!m) return;
    const sp = Math.min(m.speed, 8);
    phase.current += dt * (2.2 + sp * 1.55);
    const a = sp > 0.05 ? Math.sin(phase.current) * Math.min(0.85, 0.22 + sp * 0.12) : 0;
    const sit = m.sit ? 1 : 0;
    if (legL.current && legR.current) {
      legL.current.rotation.x = sit ? -1.45 : a;
      legR.current.rotation.x = sit ? -1.45 : -a;
    }
    if (armL.current && armR.current) {
      armL.current.rotation.x = -a * 0.9 + (sit ? -0.4 : 0);
      armR.current.rotation.x = a * 0.9 - (m.wave ?? 0) * 2.4 + (sit ? -0.4 : 0);
      armR.current.rotation.z = -(m.wave ?? 0) * 0.3 - 0.06;
      armL.current.rotation.z = 0.06;
    }
    if (body.current) {
      const bob = sp > 0.05 ? Math.abs(Math.sin(phase.current)) * 0.04 * Math.min(1, sp / 3) : Math.sin(phase.current * 0.4) * 0.006;
      body.current.position.y = bob - sit * 0.38;
      body.current.rotation.x = sp > 3 ? 0.12 : 0;
    }
  });

  return (
    <group scale={s}>
      <group ref={body}>
        {/* legs */}
        {([['L', legL, 0.1], ['R', legR, -0.1]] as const).map(([k, ref, x]) => (
          <group key={k} ref={ref} position={[x, 0.86, 0]}>
            <mesh geometry={geo.limb} material={pants} position={[0, -0.36, 0]} castShadow />
            <mesh geometry={geo.shoe} material={shoe} position={[0, -0.8, 0.04]} castShadow />
          </group>
        ))}
        {/* torso, coat, bag */}
        <mesh geometry={geo.torso} material={shirt} position={[0, 1.13, 0]} scale={[1, 1, 0.75]} castShadow />
        {coat && <mesh geometry={geo.coat} material={coat} position={[0, 1.02, 0]} scale={[1, 1, 0.8]} castShadow />}
        {bag && <mesh geometry={geo.bag} material={bag} position={[0, 1.15, -0.2]} castShadow />}
        {/* arms */}
        {([['L', armL, 0.27], ['R', armR, -0.27]] as const).map(([k, ref, x]) => (
          <group key={k} ref={ref} position={[x, 1.36, 0]}>
            <mesh geometry={geo.arm} material={coat ?? shirt} position={[0, -0.22, 0]} castShadow />
            <mesh geometry={geo.hand} material={skin} position={[0, -0.46, 0]} />
          </group>
        ))}
        {/* head */}
        <group position={[0, 1.66, 0]}>
          <mesh geometry={geo.head} material={skin} castShadow />
          {look.hat?.kind !== 'hood' && <mesh geometry={geo.hair} material={hair} rotation={[-0.35, 0, 0]} />}
          <mesh geometry={geo.eye} material={eyeMat} position={[0.06, 0.02, 0.155]} />
          <mesh geometry={geo.eye} material={eyeMat} position={[-0.06, 0.02, 0.155]} />
          <mesh geometry={geo.nose} material={skin} position={[0, -0.03, 0.17]} />
          {hat && look.hat?.kind === 'cap' && (
            <group position={[0, 0.03, 0]}>
              <mesh geometry={geo.capTop} material={hat} castShadow />
              <mesh geometry={geo.capBrim} material={hat} position={[0, 0.0, 0.16]} />
            </group>
          )}
          {hat && look.hat?.kind === 'wide' && (
            <group position={[0, 0.1, 0]}>
              <mesh geometry={geo.wideBrim} material={hat} castShadow />
              <mesh geometry={geo.wideTop} material={hat} position={[0, 0.08, 0]} castShadow />
            </group>
          )}
          {hat && look.hat?.kind === 'winter' && (
            <group position={[0, 0.07, -0.015]} rotation-x={-0.16}>
              <mesh geometry={geo.winterBrim} material={mat('#f2f4f8', 0.95)} castShadow />
              <mesh geometry={geo.winterCone} material={hat} castShadow />
              <group position={[0, 0.23, -0.005]} rotation={[-0.95, 0, 0.35]}>
                <mesh geometry={geo.winterTip} material={hat} castShadow />
                <mesh geometry={geo.winterPom} material={mat('#f2f4f8', 0.95)} position={[0, 0.2, 0]} castShadow />
              </group>
            </group>
          )}
          {hat && look.hat?.kind === 'beanie' && <mesh geometry={geo.capTop} material={hat} position={[0, 0.04, 0]} scale={[1.02, 1.15, 1.02]} castShadow />}
        </group>
      </group>
    </group>
  );
}

export const Humanoid = memo(HumanoidImpl);

/** The player's own look. */
export const PLAYER_LOOK: NpcLook = {
  skin: '#f0c49c',
  shirt: '#2f7de8',
  pants: '#2a2f3a',
  hair: '#3a2416',
  hat: { color: '#e8463a', kind: 'cap' },
  bag: '#f2b23a',
};

