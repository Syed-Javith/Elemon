import { memo, useMemo, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Look } from '../../data/species';
import { gameClock } from '../../store/cameraStore';
import { GEO } from './geometries';

type V3 = [number, number, number];
type GeoKey = Exclude<keyof typeof GEO, never>;

const BOX = new THREE.BoxGeometry(1, 1, 1);
const HORN = '#f3e7c9';

interface BlobProps {
  geo?: GeoKey | 'box';
  p?: V3;
  s?: V3 | number;
  r?: V3;
  color: string;
  emissive?: string;
  ei?: number;
  rough?: number;
  metal?: number;
  opacity?: number;
  side?: THREE.Side;
  children?: ReactNode;
}

function Blob({ geo = 'sphere', p, s = 1, r, color, emissive, ei = 0, rough = 0.5, metal = 0, opacity, side }: BlobProps) {
  const g = geo === 'box' ? BOX : (GEO[geo] as THREE.BufferGeometry);
  return (
    <mesh geometry={g} position={p} scale={s} rotation={r} castShadow receiveShadow>
      <meshStandardMaterial
        color={color}
        emissive={emissive ?? '#000000'}
        emissiveIntensity={ei}
        roughness={rough}
        metalness={metal}
        transparent={opacity !== undefined}
        opacity={opacity ?? 1}
        side={side ?? THREE.FrontSide}
      />
    </mesh>
  );
}

function Eye({ p, r, glow }: { p: V3; r: number; glow?: string }) {
  if (glow) {
    return (
      <group position={p}>
        <Blob s={[r, r * 1.25, r * 0.6]} color={glow} emissive={glow} ei={2.2} />
      </group>
    );
  }
  return (
    <group position={p}>
      <Blob s={r} color="#ffffff" rough={0.2} emissive="#ffffff" ei={0.08} />
      <Blob p={[0, 0, r * 0.52]} s={r * 0.62} color="#15131c" rough={0.15} />
      <Blob p={[r * 0.18, r * 0.25, r * 0.98]} s={r * 0.2} color="#ffffff" emissive="#ffffff" ei={1.2} />
    </group>
  );
}

function Head({ look, r, headRef, snout = true }: { look: Look; r: number; headRef: React.RefObject<THREE.Group | null>; snout?: boolean }) {
  const horns = look.horns ?? 0;
  return (
    <group ref={headRef}>
      <Blob s={[r, r * 0.92, r * 0.95]} color={look.body} />
      {snout && <Blob p={[0, -r * 0.28, r * 0.72]} s={[r * 0.55, r * 0.4, r * 0.45]} color={look.belly} />}
      <Eye p={[-r * 0.42, r * 0.12, r * 0.74]} r={r * 0.2} />
      <Eye p={[r * 0.42, r * 0.12, r * 0.74]} r={r * 0.2} />
      {look.ears === 'pointy' &&
        [-1, 1].map((sx) => (
          <group key={sx} position={[sx * r * 0.55, r * 0.72, -r * 0.1]} rotation={[0, 0, -sx * 0.35]}>
            <Blob geo="cone" p={[0, r * 0.25, 0]} s={[r * 0.26, r * 0.62, r * 0.2]} color={look.body} />
            <Blob geo="cone" p={[0, r * 0.22, r * 0.05]} s={[r * 0.14, r * 0.45, r * 0.1]} color={look.accent} />
          </group>
        ))}
      {look.ears === 'round' &&
        [-1, 1].map((sx) => <Blob key={sx} p={[sx * r * 0.7, r * 0.66, -r * 0.05]} s={[r * 0.3, r * 0.3, r * 0.12]} color={look.accent} />)}
      {look.ears === 'fin' &&
        [-1, 1].map((sx) => (
          <Blob key={sx} p={[sx * r * 0.95, r * 0.2, -r * 0.15]} s={[r * 0.08, r * 0.38, r * 0.48]} r={[0.3, 0, sx * 0.4]} color={look.accent} />
        ))}
      {horns === 1 && <Blob geo="cone" p={[0, r * 1.05, r * 0.25]} s={[r * 0.16, r * 0.55, r * 0.16]} r={[0.45, 0, 0]} color={HORN} />}
      {horns >= 2 &&
        [-1, 1].map((sx) => (
          <Blob key={sx} geo="cone" p={[sx * r * 0.48, r * 0.95, -r * 0.15]} s={[r * 0.14, r * 0.7, r * 0.14]} r={[-0.5, 0, -sx * 0.35]} color={HORN} />
        ))}
    </group>
  );
}

function Tail({ look, tailRef, flameRef }: { look: Look; tailRef: React.RefObject<THREE.Group | null>; flameRef: React.RefObject<THREE.Group | null> }) {
  const kind = look.tail ?? 'none';
  if (kind === 'none') return <group ref={tailRef} />;
  const segs = kind === 'thin' ? 5 : 3;
  const chain = Array.from({ length: segs }, (_, i) => {
    const u = (i + 1) / segs;
    return { p: [0, u * 0.22 + Math.sin(u * 2) * 0.05, -u * 0.42] as V3, r: 0.11 * (1 - u * 0.55) * (kind === 'thin' ? 0.6 : 1) };
  });
  const tip = chain[chain.length - 1].p;
  return (
    <group ref={tailRef}>
      {chain.map((c, i) => (
        <Blob key={i} p={c.p} s={c.r} color={look.body} />
      ))}
      <group position={[tip[0], tip[1] + 0.05, tip[2] - 0.05]}>
        {kind === 'flame' && (
          <group ref={flameRef}>
            <Blob geo="cone" p={[0, 0.16, 0]} s={[0.13, 0.36, 0.13]} color="#ff6a1f" emissive="#ff4a00" ei={2.4} opacity={0.92} />
            <Blob geo="cone" p={[0, 0.12, 0]} s={[0.075, 0.24, 0.075]} color="#ffe27a" emissive="#ffd23d" ei={3} />
          </group>
        )}
        {kind === 'leaf' && <Blob p={[0, 0.12, -0.08]} s={[0.04, 0.26, 0.34]} r={[0.6, 0, 0]} color={look.accent} />}
        {kind === 'fin' && <Blob p={[0, 0.06, -0.12]} s={[0.04, 0.3, 0.26]} r={[0.3, 0, 0]} color={look.accent} />}
        {kind === 'bolt' && (
          <group>
            <Blob geo="box" p={[0, 0.08, 0]} s={[0.05, 0.22, 0.1]} r={[0.6, 0, 0]} color={look.body} />
            <Blob geo="box" p={[0, 0.2, -0.08]} s={[0.05, 0.22, 0.1]} r={[-0.6, 0, 0]} color={look.body} />
            <Blob geo="box" p={[0, 0.33, 0]} s={[0.05, 0.26, 0.14]} r={[0.6, 0, 0]} color={look.body} />
          </group>
        )}
        {kind === 'feather' &&
          [-0.5, 0, 0.5].map((a) => (
            <mesh key={a} geometry={GEO.feather} rotation={[0, Math.PI / 2, 0.4 + a * 0.6]} scale={0.5} castShadow>
              <meshStandardMaterial color={look.accent} side={THREE.DoubleSide} roughness={0.6} />
            </mesh>
          ))}
      </group>
    </group>
  );
}

function Wings({ look, size, at, leftRef, rightRef, color }: { look: Look; size: number; at: V3; leftRef: React.RefObject<THREE.Group | null>; rightRef: React.RefObject<THREE.Group | null>; color: string }) {
  return (
    <group position={at}>
      {[-1, 1].map((sx) => (
        <group key={sx} ref={sx < 0 ? leftRef : rightRef} position={[sx * 0.08, 0, 0]}>
          <group rotation={[0, sx * 0.5, 0]} scale={[sx * size, size, size]}>
            <mesh geometry={GEO.wing} castShadow>
              <meshStandardMaterial color={color} side={THREE.DoubleSide} roughness={0.55} />
            </mesh>
            <mesh geometry={GEO.capsule} position={[0.5, 0.28, 0.01]} rotation={[0, 0, -1.07]} scale={[0.035, 0.38, 0.035]}>
              <meshStandardMaterial color={look.body} roughness={0.5} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}

function Plant({ stage, look }: { stage: number; look: Look }) {
  if (stage === 1)
    return (
      <group>
        <Blob s={[0.17, 0.2, 0.17]} color="#3d8a4c" />
        <Blob geo="cone" p={[0, 0.24, 0]} s={[0.04, 0.16, 0.04]} color="#79d96b" />
        <Blob p={[0.07, 0.3, 0]} s={[0.1, 0.03, 0.06]} r={[0, 0, 0.5]} color="#79d96b" />
      </group>
    );
  if (stage === 2)
    return (
      <group>
        {[-1, 1].map((sx) => (
          <Blob key={sx} p={[sx * 0.3, 0.02, 0]} s={[0.34, 0.03, 0.16]} r={[0, 0, sx * 0.25]} color="#2f7a3f" />
        ))}
        {Array.from({ length: 5 }, (_, i) => {
          const a = (i / 5) * Math.PI * 2;
          return <Blob key={i} geo="cone" p={[Math.cos(a) * 0.07, 0.2, Math.sin(a) * 0.07]} s={[0.1, 0.4, 0.1]} r={[Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18]} color={look.accent} />;
        })}
      </group>
    );
  return (
    <group>
      <Blob geo="cylinder" p={[0, 0.06, 0]} s={[0.1, 0.14, 0.1]} color="#5a3d2b" />
      {Array.from({ length: 4 }, (_, i) => {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        return <Blob key={`l${i}`} p={[Math.cos(a) * 0.38, 0.06, Math.sin(a) * 0.38]} s={[0.4, 0.03, 0.18]} r={[0, -a, 0.12]} color="#256b35" />;
      })}
      {Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2;
        return <Blob key={`p${i}`} p={[Math.cos(a) * 0.3, 0.2, Math.sin(a) * 0.3]} s={[0.32, 0.05, 0.17]} r={[0, -a, 0.35]} color={look.accent} />;
      })}
      <Blob p={[0, 0.24, 0]} s={0.14} color="#ffd84a" emissive="#ffb000" ei={0.6} />
    </group>
  );
}

function Spikes({ n, from, to, color, size = 0.12 }: { n: number; from: V3; to: V3; color: string; size?: number }) {
  return (
    <group>
      {Array.from({ length: n }, (_, i) => {
        const u = n === 1 ? 0.5 : i / (n - 1);
        const p: V3 = [0, from[1] + (to[1] - from[1]) * u, from[2] + (to[2] - from[2]) * u];
        const sz = size * (1 - Math.abs(u - 0.4) * 0.6);
        return <Blob key={i} geo="cone" p={p} s={[sz * 0.7, sz * 1.8, sz * 0.7]} r={[-0.35, 0, 0]} color={color} />;
      })}
    </group>
  );
}

function ProceduralCreatureImpl({ look, seed = 0 }: { look: Look; seed?: number }) {
  const root = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);
  const flame = useRef<THREE.Group>(null);
  const wingL = useRef<THREE.Group>(null);
  const wingR = useRef<THREE.Group>(null);
  const mane = useRef<THREE.Group>(null);
  const segs = useRef<(THREE.Group | null)[]>([]);
  const skirt = useRef<THREE.Group>(null);
  const hs = look.headSize ?? 1;
  const phase = useMemo(() => seed * 1.37 + Math.random() * 10, [seed]);

  useFrame(() => {
    const t = gameClock.t + phase;
    const big = look.scale > 1.2;
    const breath = Math.sin(t * (big ? 1.6 : 2.4));
    if (torso.current) torso.current.scale.set(1 + breath * 0.012, 1 + breath * 0.028, 1 + breath * 0.012);
    if (root.current) root.current.position.y = look.hover ? 0.32 + Math.sin(t * 2.2) * 0.08 : 0;
    if (head.current) {
      head.current.rotation.x = Math.sin(t * 1.3) * 0.06;
      head.current.rotation.y = Math.sin(t * 0.7) * 0.14;
    }
    if (tail.current) tail.current.rotation.y = Math.sin(t * 3.1) * 0.35;
    if (flame.current) {
      const f = 1 + Math.sin(t * 23) * 0.12 + Math.sin(t * 37) * 0.08;
      flame.current.scale.set(1 / Math.sqrt(f), f, 1 / Math.sqrt(f));
    }
    const flapSpeed = look.kind === 'bird' ? 12 : 3.2;
    const flapAmp = look.kind === 'bird' ? 0.7 : 0.35;
    const flap = Math.sin(t * flapSpeed) * flapAmp;
    if (wingL.current) wingL.current.rotation.z = -0.25 - flap;
    if (wingR.current) wingR.current.rotation.z = 0.25 + flap;
    if (mane.current) mane.current.scale.setScalar(1 + Math.sin(t * 18) * 0.06);
    if (skirt.current) skirt.current.children.forEach((c, i) => (c.rotation.z = Math.PI + Math.sin(t * 4 + i) * 0.25));
    segs.current.forEach((g, i) => {
      if (!g) return;
      const u = i / Math.max(1, segs.current.length - 1);
      g.position.x = Math.sin(u * Math.PI * 1.6 - t * 2.2) * 0.22 * (1 - u * 0.6);
    });
  });

  const body = (() => {
    switch (look.kind) {
      case 'biped': {
        const r = 0.36 * hs;
        return (
          <>
            {[-1, 1].map((sx) => (
              <group key={sx} position={[sx * 0.2, 0.3, 0]}>
                <Blob geo="capsule" p={[0, -0.05, 0]} s={[0.13, 0.1, 0.13]} color={look.body} />
                <Blob p={[0, -0.22, 0.07]} s={[0.15, 0.08, 0.21]} color={look.body} />
              </group>
            ))}
            <group ref={torso}>
              <Blob p={[0, 0.74, 0]} s={[0.42, 0.48, 0.38]} color={look.body} />
              <Blob p={[0, 0.7, 0.17]} s={[0.32, 0.38, 0.24]} color={look.belly} />
              {[-1, 1].map((sx) => (
                <group key={sx} position={[sx * 0.38, 0.88, 0.12]} rotation={[0.5, 0, sx * 0.8]}>
                  <Blob geo="capsule" p={[0, -0.1, 0]} s={[0.075, 0.08, 0.075]} color={look.body} />
                  <Blob geo="cone" p={[0, -0.27, 0.03]} s={[0.04, 0.08, 0.04]} r={[Math.PI, 0, 0]} color={HORN} />
                </group>
              ))}
              {look.spikes ? <Spikes n={look.spikes} from={[0, 1.08, -0.18]} to={[0, 0.5, -0.36]} color={look.accent} /> : null}
              {look.wings ? (
                <Wings look={look} size={look.wings === 2 ? 0.95 : 0.55} at={[0, 0.98, -0.26]} leftRef={wingL} rightRef={wingR} color={look.accent} />
              ) : null}
              <group position={[0, 0.55, -0.3]}>
                <Tail look={look} tailRef={tail} flameRef={flame} />
              </group>
              <group position={[0, 1.18 + (hs - 1) * 0.15, 0.05]}>
                <Head look={look} r={r} headRef={head} />
              </group>
            </group>
          </>
        );
      }
      case 'quad': {
        const r = 0.34 * hs;
        return (
          <>
            {[-1, 1].map((sx) =>
              [-1, 1].map((sz) => (
                <group key={`${sx}${sz}`} position={[sx * 0.25, 0.28, sz * 0.32]}>
                  <Blob geo="capsule" p={[0, -0.04, 0]} s={[0.11, 0.08, 0.11]} color={look.body} />
                  <Blob p={[0, -0.2, 0.05]} s={[0.13, 0.07, 0.17]} color={look.body} />
                </group>
              )),
            )}
            <group ref={torso}>
              <Blob p={[0, 0.55, 0]} s={[0.42, 0.36, 0.58]} color={look.body} />
              <Blob p={[0, 0.46, 0.06]} s={[0.34, 0.26, 0.48]} color={look.belly} />
              {look.shell ? (
                <group position={[0, 0.62, -0.03]}>
                  <Blob geo="hemi" s={[0.46, 0.36, 0.6]} color={look.accent} rough={0.35} metal={0.1} />
                  <mesh geometry={GEO.torus} rotation={[Math.PI / 2, 0, 0]} scale={[0.46, 0.6, 0.5]} castShadow>
                    <meshStandardMaterial color={look.belly} roughness={0.4} />
                  </mesh>
                  {look.shell === 2 &&
                    [[-0.18, 0.3, 0.12], [0.16, 0.32, -0.05], [0, 0.36, -0.25], [-0.05, 0.3, 0.3], [0.24, 0.22, 0.2]].map((p, i) => (
                      <Blob key={i} geo="dodeca" p={p as V3} s={0.1 + (i % 3) * 0.03} color="#8a7a60" rough={0.9} />
                    ))}
                </group>
              ) : null}
              {look.plant ? (
                <group position={[0, 0.82, -0.08]}>
                  <Plant stage={look.plant} look={look} />
                </group>
              ) : null}
              {look.spikes ? (
                <Spikes n={look.spikes} from={[0, look.shell ? 0.98 : 0.9, 0.3]} to={[0, look.shell ? 0.9 : 0.82, -0.42]} color={look.plant ? '#f0e2c0' : look.accent} size={0.1} />
              ) : null}
              {look.mane && (
                <group ref={mane} position={[0, 0.78, 0.42]}>
                  {Array.from({ length: 10 }, (_, i) => {
                    const a = (i / 10) * Math.PI * 2;
                    return (
                      <Blob key={i} geo="cone" p={[Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0]} s={[0.07, 0.24, 0.07]} r={[0, 0, a - Math.PI / 2]} color="#ff7a2f" emissive="#ff4a00" ei={1.8} />
                    );
                  })}
                </group>
              )}
              <group position={[0, 0.62, -0.55]}>
                <Tail look={look} tailRef={tail} flameRef={flame} />
              </group>
              <group position={[0, 0.84 + (hs - 1) * 0.1, 0.56]}>
                <Head look={look} r={r} headRef={head} />
              </group>
            </group>
          </>
        );
      }
      case 'bird': {
        const r = 0.27 * hs;
        return (
          <>
            {[-1, 1].map((sx) => (
              <Blob key={sx} geo="cylinder" p={[sx * 0.1, 0.2, 0]} s={[0.025, 0.25, 0.025]} color={look.accent} />
            ))}
            <group ref={torso}>
              <Blob p={[0, 0.52, 0]} s={[0.32, 0.32, 0.38]} color={look.body} />
              <Blob p={[0, 0.47, 0.13]} s={[0.24, 0.24, 0.24]} color={look.belly} />
              <Wings look={look} size={0.55} at={[0, 0.6, -0.02]} leftRef={wingL} rightRef={wingR} color={look.body} />
              <group position={[0, 0.48, -0.32]} rotation={[-0.4, 0, 0]}>
                <Tail look={look} tailRef={tail} flameRef={flame} />
              </group>
              <group position={[0, 0.9, 0.16]}>
                <group ref={head}>
                  <Blob s={r} color={look.body} />
                  <Blob geo="cone" p={[0, -0.03, r * 1.05]} s={[r * 0.28, r * 0.6, r * 0.28]} r={[Math.PI / 2, 0, 0]} color={look.accent} />
                  <Eye p={[-r * 0.45, r * 0.18, r * 0.72]} r={r * 0.22} />
                  <Eye p={[r * 0.45, r * 0.18, r * 0.72]} r={r * 0.22} />
                  <Blob geo="cone" p={[0, r * 1.05, -r * 0.1]} s={[r * 0.12, r * 0.5, r * 0.12]} r={[-0.5, 0, 0]} color={look.accent} />
                </group>
              </group>
            </group>
          </>
        );
      }
      case 'ghost': {
        const eye = look.eye ?? '#ffe14d';
        return (
          <group ref={torso}>
            <Blob p={[0, 0.85, 0]} s={0.5} color={look.body} emissive={look.belly} ei={0.35} opacity={0.88} />
            <group ref={skirt}>
              {Array.from({ length: 7 }, (_, i) => {
                const a = (i / 7) * Math.PI * 2;
                return (
                  <group key={i} position={[Math.cos(a) * 0.3, 0.48, Math.sin(a) * 0.3]} rotation={[0, 0, Math.PI]}>
                    <Blob geo="cone" p={[0, 0.15, 0]} s={[0.16, 0.38, 0.16]} color={look.body} emissive={look.belly} ei={0.35} opacity={0.85} />
                  </group>
                );
              })}
            </group>
            <group ref={head} position={[0, 0.92, 0.38]}>
              <Eye p={[-0.16, 0.05, 0.05]} r={0.09} glow={eye} />
              <Eye p={[0.16, 0.05, 0.05]} r={0.09} glow={eye} />
              <mesh position={[0, -0.16, 0.06]} rotation={[0, 0, Math.PI]} scale={0.12}>
                <torusGeometry args={[1, 0.18, 8, 16, Math.PI]} />
                <meshStandardMaterial color="#1a0f2e" />
              </mesh>
            </group>
            {[-1, 1].map((sx) => (
              <Blob key={sx} p={[sx * 0.58, 0.8, 0.1]} s={[0.12, 0.16, 0.12]} color={look.body} emissive={look.belly} ei={0.35} opacity={0.85} />
            ))}
            <Blob geo="cone" p={[0.12, 1.38, -0.05]} s={[0.12, 0.28, 0.12]} r={[0, 0, -0.5]} color={look.accent} opacity={0.85} />
          </group>
        );
      }
      case 'golem':
        return (
          <group ref={torso}>
            {[-1, 1].map((sx) => (
              <Blob key={`f${sx}`} geo="dodeca" p={[sx * 0.24, 0.1, 0.05]} s={[0.14, 0.1, 0.16]} color={look.accent} rough={0.95} />
            ))}
            <Blob geo="dodeca" p={[0, 0.52, 0]} s={[0.5, 0.45, 0.46]} color={look.body} rough={0.95} />
            <Blob geo="dodeca" p={[0.2, 0.85, -0.1]} s={0.12} color={look.belly} rough={0.95} />
            <Blob geo="dodeca" p={[-0.25, 0.3, 0.3]} s={0.08} color={look.belly} rough={0.95} />
            {[-1, 1].map((sx) => (
              <group key={`a${sx}`} position={[sx * 0.55, 0.48, 0.1]}>
                <Blob geo="dodeca" s={0.17} color={look.body} rough={0.95} />
                <Blob geo="dodeca" p={[sx * 0.06, -0.2, 0.05]} s={0.13} color={look.accent} rough={0.95} />
              </group>
            ))}
            <group ref={head} position={[0, 0.62, 0.38]}>
              <Eye p={[-0.15, 0, 0]} r={0.08} />
              <Eye p={[0.15, 0, 0]} r={0.08} />
              <Blob geo="box" p={[0, 0.13, 0.03]} s={[0.4, 0.05, 0.06]} r={[0, 0, 0]} color={look.accent} />
            </group>
          </group>
        );
      case 'serpent': {
        const n = 9;
        const pts = Array.from({ length: n }, (_, i) => {
          const u = i / (n - 1);
          return { p: [0, 0.22 + u * 1.2, -1.0 + u * 1.25] as V3, r: 0.17 + Math.sin(u * Math.PI) * 0.12 };
        });
        return (
          <group ref={torso}>
            {pts.map((s, i) => (
              <group key={i} position={s.p} ref={(g) => { segs.current[i] = g; }}>
                <Blob s={s.r} color={look.body} />
                <Blob p={[0, -s.r * 0.25, s.r * 0.5]} s={[s.r * 0.75, s.r * 0.7, s.r * 0.6]} color={look.belly} />
                {i % 2 === 1 && i < n - 1 && <Blob geo="cone" p={[0, s.r * 0.9, -s.r * 0.2]} s={[0.05, 0.2, 0.12]} r={[-0.5, 0, 0]} color={look.accent} />}
                {i === 0 && <Blob p={[0, 0.08, -0.22]} s={[0.04, 0.3, 0.26]} r={[0.5, 0, 0]} color={look.accent} />}
              </group>
            ))}
            <group position={[0, 1.55, 0.42]}>
              <Head look={look} r={0.3 * hs} headRef={head} />
              {[-1, 1].map((sx) => (
                <Blob key={sx} geo="cylinder" p={[sx * 0.22, -0.1, 0.32]} s={[0.012, 0.3, 0.012]} r={[1.2, 0, sx * 0.9]} color={look.belly} />
              ))}
            </group>
          </group>
        );
      }
    }
  })();

  return (
    <group scale={look.scale}>
      <group ref={root}>{body}</group>
    </group>
  );
}

/** Memoized: HUD-driven re-renders of the battle tree never rebuild the creature. */
export const ProceduralCreature = memo(ProceduralCreatureImpl);
