// Brookhollow village and the meadow's landmarks: buildings, props, the bridge, the Arena in the distance,
// the shrine, the hollow log, the grotto entrance and the blocked Highland Pass gate.
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { groundFor } from '../terrain';
import { useRegion } from './regionContext';
import type { BuildingDef, PropDef } from '../types';
import { labelTexture } from './labels';
import { snowCapped } from '../../season/snow'; // season

/** Ground height in the region being rendered. */
function useGy() {
  const G = groundFor(useRegion());
  return (x: number, z: number) => G.height(x, z);
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();
function M(color: string, rough = 0.85, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  const k = `${color}|${rough}|${JSON.stringify(extra)}`;
  let m = matCache.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
    if (!extra.emissive) snowCapped(m); // season
    matCache.set(k, m);
  }
  return m;
}
const WOOD = '#8a6440', DARK_WOOD = '#5a3e28', STONE = '#a8a49a', WINDOW = '#9ad0f0';

function gableGeometry(w: number, h: number, d: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(0, h);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
}

function Building({ b }: { b: BuildingDef }) {
  const [w, h, d] = b.size;
  const roofH = b.kind === 'training' ? 1.6 : w * 0.38;
  const gy = useGy();
  const y = gy(b.pos[0], b.pos[1]);
  const gable = useMemo(() => gableGeometry(w, roofH, d), [w, roofH, d]);
  useEffect(() => () => gable.dispose(), [gable]);
  const pitch = Math.atan2(roofH, w / 2);
  const slab = Math.hypot(w / 2, roofH) + 0.45;
  const doorW = b.kind === 'training' ? 2.4 : b.kind === 'barn' ? 2.6 : 1.1;
  const doorH = b.kind === 'training' ? 2.8 : b.kind === 'barn' ? 3 : 2;
  const windows = b.kind === 'barn' ? [] : [-w / 2 + 1.3, w / 2 - 1.3];
  return (
    <group position={[b.pos[0], y - 0.15, b.pos[1]]} rotation-y={b.rot}>
      {/* foundation + walls */}
      <mesh position={[0, 0.2, 0]} receiveShadow castShadow material={M(STONE, 0.95)}>
        <boxGeometry args={[w + 0.3, 0.5, d + 0.3]} />
      </mesh>
      <mesh position={[0, h / 2 + 0.3, 0]} castShadow receiveShadow material={M(b.wall, 0.9)}>
        <boxGeometry args={[w, h, d]} />
      </mesh>
      {/* corner beams */}
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz], i) => (
        <mesh key={i} position={[(sx * w) / 2, h / 2 + 0.3, (sz * d) / 2]} material={M(DARK_WOOD)} castShadow>
          <boxGeometry args={[0.28, h, 0.28]} />
        </mesh>
      ))}
      {/* gable + roof */}
      {b.kind === 'training' ? (
        <>
          <mesh position={[0, h + 0.3 + 0.35, 0]} castShadow material={M(b.roof, 0.6)}>
            <boxGeometry args={[w + 0.8, 0.7, d + 0.8]} />
          </mesh>
          <mesh position={[0, h + 1.4, 0]} castShadow material={M(b.roof, 0.6)}>
            <cylinderGeometry args={[1.4, 1.8, 1.2, 24]} />
          </mesh>
          <mesh position={[0, h + 2.15, 0]} material={M('#ffffff', 0.4, { emissive: '#ffffff', emissiveIntensity: 0.35 })}>
            <sphereGeometry args={[0.55, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
          {/* red stripe band */}
          <mesh position={[0, 1.15, 0]} material={M(b.roof, 0.6)}>
            <boxGeometry args={[w + 0.06, 0.4, d + 0.06]} />
          </mesh>
        </>
      ) : (
        <>
          <mesh geometry={gable} position={[0, h + 0.3, 0]} material={M(b.wall, 0.9)} castShadow />
          {[-1, 1].map((sx) => (
            <mesh key={sx} position={[(sx * w) / 4, h + 0.3 + roofH / 2 + 0.06, 0]} rotation-z={-sx * pitch} castShadow receiveShadow material={M(b.roof, 0.75)}>
              <boxGeometry args={[slab, 0.22, d + 0.9]} />
            </mesh>
          ))}
          {b.kind === 'house' && (
            <mesh position={[w / 4, h + roofH * 0.7, -d / 4]} castShadow material={M(STONE, 0.95)}>
              <boxGeometry args={[0.6, 1.6, 0.6]} />
            </mesh>
          )}
        </>
      )}
      {/* door, step, windows (front = local +z) */}
      <mesh position={[0, doorH / 2 + 0.3, d / 2 + 0.03]} material={M(b.kind === 'training' ? '#3a4a5a' : DARK_WOOD, 0.6, b.kind === 'training' ? { metalness: 0.4 } : {})}>
        <boxGeometry args={[doorW, doorH, 0.08]} />
      </mesh>
      {b.kind === 'training' && (
        <mesh position={[0, doorH / 2 + 0.3, d / 2 + 0.08]} material={M(WINDOW, 0.1, { emissive: '#4a8ab0', emissiveIntensity: 0.4, transparent: true, opacity: 0.75 })}>
          <boxGeometry args={[doorW - 0.3, doorH - 0.3, 0.04]} />
        </mesh>
      )}
      <mesh position={[0, 0.25, d / 2 + 0.6]} receiveShadow material={M(STONE, 0.95)}>
        <boxGeometry args={[doorW + 0.8, 0.3, 0.9]} />
      </mesh>
      {windows.map((x) => (
        <group key={x} position={[x, h * 0.55 + 0.3, d / 2 + 0.03]}>
          <mesh material={M(WINDOW, 0.15, { emissive: '#3a6a8a', emissiveIntensity: 0.25 })}>
            <boxGeometry args={[0.9, 0.9, 0.06]} />
          </mesh>
          <mesh position={[0, -0.52, 0.06]} material={M(WOOD)}>
            <boxGeometry args={[1.1, 0.12, 0.2]} />
          </mesh>
        </group>
      ))}
      {[-1, 1].map((sx) => (
        <mesh key={sx} position={[sx * (w / 2 + 0.03), h * 0.55 + 0.3, 0]} rotation-y={Math.PI / 2} material={M(WINDOW, 0.15, { emissive: '#3a6a8a', emissiveIntensity: 0.25 })}>
          <boxGeometry args={[0.9, 0.9, 0.06]} />
        </mesh>
      ))}
      {b.sign && (
        <mesh position={[0, doorH + 0.95, d / 2 + 0.08]}>
          <planeGeometry args={[Math.min(w - 1, 6.5), 0.9]} />
          <meshStandardMaterial map={labelTexture(b.sign, { bg: b.kind === 'training' ? '#e8564a' : '#3a5a8a', fg: '#fff', border: '#ffffff' })} roughness={0.6} />
        </mesh>
      )}
    </group>
  );
}

function Fence({ p }: { p: PropDef }) {
  const len = p.len ?? 4;
  const n = Math.max(2, Math.round(len / 2) + 1);
  const gy = useGy();
  const y = gy(p.pos[0], p.pos[1]);
  return (
    <group position={[p.pos[0], y, p.pos[1]]} rotation-y={p.rot ?? 0}>
      {Array.from({ length: n }, (_, i) => {
        const x = -len / 2 + (i * len) / (n - 1);
        return (
          <mesh key={i} position={[x, 0.5, 0]} material={M('#e8dcc0')} castShadow>
            <boxGeometry args={[0.14, 1.1, 0.14]} />
          </mesh>
        );
      })}
      {[0.4, 0.8].map((h) => (
        <mesh key={h} position={[0, h, 0]} material={M('#e8dcc0')} castShadow>
          <boxGeometry args={[len, 0.1, 0.06]} />
        </mesh>
      ))}
    </group>
  );
}

function Prop({ p }: { p: PropDef }) {
  const gy = useGy();
  const y = gy(p.pos[0], p.pos[1]);
  const pos: [number, number, number] = [p.pos[0], y, p.pos[1]];
  switch (p.kind) {
    case 'well':
      return (
        <group position={pos}>
          <mesh position={[0, 0.45, 0]} material={M(STONE, 0.95)} castShadow receiveShadow>
            <cylinderGeometry args={[1, 1.05, 0.9, 16, 1, true]} />
          </mesh>
          <mesh position={[0, 0.9, 0]} rotation-x={-Math.PI / 2} material={M(STONE, 0.95)}>
            <ringGeometry args={[0.8, 1.05, 20]} />
          </mesh>
          <mesh position={[0, 0.4, 0]} rotation-x={-Math.PI / 2} material={M('#2a4a6a', 0.1)}>
            <circleGeometry args={[0.85, 20]} />
          </mesh>
          {[-0.9, 0.9].map((x) => (
            <mesh key={x} position={[x, 1.5, 0]} material={M(WOOD)} castShadow>
              <boxGeometry args={[0.14, 1.4, 0.14]} />
            </mesh>
          ))}
          <mesh position={[0, 2.35, 0]} rotation-z={Math.PI / 4} material={M('#b8583a', 0.75)} castShadow>
            <boxGeometry args={[1.0, 1.0, 1.6]} />
          </mesh>
        </group>
      );
    case 'lamp':
      return (
        <group position={pos}>
          <mesh position={[0, 1.3, 0]} material={M('#3a3a40', 0.5, { metalness: 0.5 })} castShadow>
            <cylinderGeometry args={[0.06, 0.09, 2.6, 8]} />
          </mesh>
          <mesh position={[0, 2.7, 0]} material={M('#fff2c0', 0.3, { emissive: '#ffd890', emissiveIntensity: 0.9 })}>
            <sphereGeometry args={[0.2, 12, 10]} />
          </mesh>
          <mesh position={[0, 2.93, 0]} material={M('#3a3a40', 0.5)}>
            <coneGeometry args={[0.28, 0.2, 8]} />
          </mesh>
        </group>
      );
    case 'sign':
      return (
        <group position={pos} rotation-y={p.rot ?? 0}>
          <mesh position={[0, 0.6, 0]} material={M(WOOD)} castShadow>
            <boxGeometry args={[0.12, 1.2, 0.12]} />
          </mesh>
          <mesh position={[0, 1.25, 0.05]} material={M('#c8a070')} castShadow>
            <boxGeometry args={[1.2, 0.6, 0.08]} />
          </mesh>
          {[0.1, -0.1].map((o) => (
            <mesh key={o} position={[0, 1.25 + o, 0.1]} material={M('#5a3e28')}>
              <boxGeometry args={[0.9, 0.04, 0.01]} />
            </mesh>
          ))}
        </group>
      );
    case 'bench':
      return (
        <group position={pos} rotation-y={p.rot ?? 0}>
          <mesh position={[0, 0.45, 0]} material={M(WOOD)} castShadow>
            <boxGeometry args={[1.8, 0.1, 0.5]} />
          </mesh>
          <mesh position={[0, 0.8, -0.22]} material={M(WOOD)} castShadow>
            <boxGeometry args={[1.8, 0.4, 0.08]} />
          </mesh>
          {[-0.75, 0.75].map((x) => (
            <mesh key={x} position={[x, 0.22, 0]} material={M('#3a3a40', 0.5)}>
              <boxGeometry args={[0.08, 0.45, 0.45]} />
            </mesh>
          ))}
        </group>
      );
    case 'crate':
      return (
        <mesh position={[pos[0], pos[1] + 0.4, pos[2]]} rotation-y={p.pos[0]} material={M('#a87a48')} castShadow receiveShadow>
          <boxGeometry args={[0.8, 0.8, 0.8]} />
        </mesh>
      );
    case 'flowerbed':
      return (
        <group position={pos}>
          <mesh position={[0, 0.15, 0]} material={M(DARK_WOOD)} receiveShadow>
            <boxGeometry args={[1.6, 0.3, 1.0]} />
          </mesh>
          {Array.from({ length: 10 }, (_, i) => (
            <mesh key={i} position={[-0.6 + (i % 5) * 0.3, 0.38, i < 5 ? -0.2 : 0.2]} material={M(['#ff7aa8', '#ffd23a', '#ffffff', '#b88aff', '#ff6a4a'][i % 5], 0.6)}>
              <sphereGeometry args={[0.11, 8, 6]} />
            </mesh>
          ))}
        </group>
      );
    case 'fence':
      return <Fence p={p} />;
    case 'arch':
      return (
        <group position={pos}>
          {[-2.6, 2.6].map((x) => (
            <mesh key={x} position={[x, 2.2, 0]} material={M('#e8e0d0', 0.8)} castShadow>
              <boxGeometry args={[0.8, 4.4, 0.8]} />
            </mesh>
          ))}
          <mesh position={[0, 4.6, 0]} material={M('#d8463a', 0.7)} castShadow>
            <boxGeometry args={[6.8, 0.7, 1]} />
          </mesh>
          <mesh position={[0, 4.6, -0.52]} rotation-y={Math.PI}>
            <planeGeometry args={[5, 0.6]} />
            <meshStandardMaterial map={labelTexture('ELEMON ARENA', { fg: '#ffffff' })} transparent />
          </mesh>
          <mesh position={[0, 4.6, 0.52]}>
            <planeGeometry args={[5, 0.6]} />
            <meshStandardMaterial map={labelTexture('ELEMON ARENA', { fg: '#ffffff' })} transparent />
          </mesh>
        </group>
      );
    case 'statue':
      // The Elemon Arena stadium, seen beyond the gate.
      return (
        <group position={[pos[0], pos[1] - 0.2, pos[2]]}>
          <mesh position={[0, 2.5, 0]} material={M('#e8e4dc', 0.7, { side: THREE.DoubleSide })} castShadow receiveShadow>
            <cylinderGeometry args={[10.5, 11.5, 5, 40, 1, true]} />
          </mesh>
          <mesh position={[0, 5.1, 0]} rotation-x={-Math.PI / 2} material={M('#d8463a', 0.6, { side: THREE.DoubleSide })}>
            <ringGeometry args={[9.6, 11, 40]} />
          </mesh>
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2;
            return (
              <group key={i} position={[Math.cos(a) * 11, 0, Math.sin(a) * 11]}>
                <mesh position={[0, 4, 0]} material={M('#c8c4bc', 0.6)} castShadow>
                  <cylinderGeometry args={[0.18, 0.22, 8, 8]} />
                </mesh>
                <mesh position={[0, 7.4, 0]} rotation-y={-a} material={M(['#e8463a', '#3a8ae8', '#4ab848', '#f2c83a'][i % 4], 0.7, { side: THREE.DoubleSide })}>
                  <planeGeometry args={[0.1, 1.4]} />
                </mesh>
                <mesh position={[0, 8.1, 0]} material={M('#fff8e0', 0.3, { emissive: '#fff0c0', emissiveIntensity: 0.8 })}>
                  <boxGeometry args={[0.7, 0.4, 0.7]} />
                </mesh>
              </group>
            );
          })}
          <mesh position={[0, 0.05, 0]} rotation-x={-Math.PI / 2} material={M('#5aa040', 0.9)} receiveShadow>
            <circleGeometry args={[10.4, 40]} />
          </mesh>
        </group>
      );
    case 'ruin':
      return (
        <group position={pos}>
          {Array.from({ length: 6 }, (_, i) => {
            const a = (i / 6) * Math.PI * 2;
            const hh = [3, 1.4, 2.6, 0.9, 3.2, 2][i];
            return (
              <mesh key={i} position={[Math.cos(a) * 4.2, hh / 2, Math.sin(a) * 4.2]} rotation={[0.05 * (i - 3), a, 0.04 * i]} material={M('#9a988e', 0.95, { flatShading: true })} castShadow receiveShadow>
                <boxGeometry args={[1.1, hh, 0.9]} />
              </mesh>
            );
          })}
          <mesh position={[0, 0.35, 0]} material={M('#8a887e', 0.95)} castShadow receiveShadow>
            <cylinderGeometry args={[1.2, 1.4, 0.7, 8]} />
          </mesh>
          <mesh position={[0, 0.85, 0]} material={M('#a8f0d8', 0.3, { emissive: '#4ad8a8', emissiveIntensity: 0.8 })}>
            <octahedronGeometry args={[0.35, 0]} />
          </mesh>
        </group>
      );
    case 'log':
      return (
        <group position={[pos[0], pos[1] + 0.75, pos[2]]} rotation-y={p.rot ?? 0}>
          <mesh rotation-z={Math.PI / 2} material={M('#6a4a30', 0.95)} castShadow receiveShadow>
            <cylinderGeometry args={[0.95, 1.1, 10, 14, 1, true]} />
          </mesh>
          <mesh position={[-5, 0, 0]} rotation-y={-Math.PI / 2} material={M('#3a2618', 0.95)}>
            <ringGeometry args={[0.6, 0.95, 14]} />
          </mesh>
          <mesh position={[5, 0, 0]} rotation-y={Math.PI / 2} material={M('#c8a070', 0.9)}>
            <circleGeometry args={[1.1, 14]} />
          </mesh>
          {[-2.5, 0.5, 3].map((x) => (
            <mesh key={x} position={[x, 0.9, 0.2]} material={M('#4f9a3c', 0.8)}>
              <sphereGeometry args={[0.35, 8, 6]} />
            </mesh>
          ))}
        </group>
      );
    case 'cave':
      return (
        <group position={pos} rotation-y={p.rot ?? 0}>
          {[[-2.6, 1.8, 0, 2.4], [2.6, 1.6, 0, 2.2], [0, 3.6, -0.5, 2.8], [-1.2, 1.2, -2, 2.6], [1.6, 1, -2.2, 2.4]].map(([x, y2, z, s], i) => (
            <mesh key={i} position={[x, y2, z]} scale={s} material={M('#7a7a72', 0.95, { flatShading: true })} castShadow receiveShadow>
              <dodecahedronGeometry args={[1, 0]} />
            </mesh>
          ))}
          <mesh position={[0, 1.2, 0.9]} material={M('#0a0c0a', 1)}>
            <circleGeometry args={[1.3, 16]} />
          </mesh>
          {[[-0.6, 0.5], [0.5, 1.4], [0.8, 0.4]].map(([x, y2], i) => (
            <mesh key={i} position={[x, y2, 0.95]} material={M('#a8ffb8', 0.4, { emissive: '#4adf6a', emissiveIntensity: 1 })}>
              <sphereGeometry args={[0.07, 6, 5]} />
            </mesh>
          ))}
        </group>
      );
    case 'gate':
      return (
        <group position={pos} rotation-y={p.rot ?? 0}>
          {[-3, 3].map((z) => (
            <mesh key={z} position={[0, 1.2, z]} material={M(WOOD)} castShadow>
              <boxGeometry args={[0.3, 2.4, 0.3]} />
            </mesh>
          ))}
          <mesh position={[0, 1.4, 0]} material={M('#e8c83a', 0.6)} castShadow>
            <boxGeometry args={[0.15, 0.3, 6]} />
          </mesh>
          {/* rockslide behind the barrier */}
          {Array.from({ length: 9 }, (_, i) => (
            <mesh key={i} position={[1.5 + (i % 3) * 1.4, 0.6 + (i % 4) * 0.4, -3 + i * 0.75]} scale={0.9 + (i % 3) * 0.5} material={M('#8a7a6a', 0.95, { flatShading: true })} castShadow>
              <dodecahedronGeometry args={[1, 0]} />
            </mesh>
          ))}
        </group>
      );
    default:
      return null;
  }
}

function Bridge() {
  const L = useRegion();
  const gy = useGy();
  return (
    <>
      {L.bridges.map((b, i) => {
        const y = Math.max(0.3, gy(b.pos[0], b.pos[1]));
        return (
          <group key={i} position={[b.pos[0], 0, b.pos[1]]} rotation-y={b.rot}>
            <mesh position={[0, 0.3, 0]} material={M(WOOD, 0.9)} castShadow receiveShadow>
              <boxGeometry args={[3.2, 0.25, b.length]} />
            </mesh>
            {Array.from({ length: Math.floor(b.length / 0.7) }, (_, k) => (
              <mesh key={k} position={[0, 0.44, -b.length / 2 + 0.35 + k * 0.7]} material={M(k % 2 ? '#9a7048' : '#8a6440', 0.9)}>
                <boxGeometry args={[3.1, 0.04, 0.6]} />
              </mesh>
            ))}
            {[-1.55, 1.55].map((x) => (
              <group key={x}>
                <mesh position={[x, 0.95, 0]} material={M(DARK_WOOD)} castShadow>
                  <boxGeometry args={[0.12, 0.12, b.length]} />
                </mesh>
                {Array.from({ length: 6 }, (_, k) => (
                  <mesh key={k} position={[x, 0.3, -b.length / 2 + (k * b.length) / 5]} material={M(DARK_WOOD)} castShadow>
                    <boxGeometry args={[0.18, 1.6 + y * 0, 0.18]} />
                  </mesh>
                ))}
              </group>
            ))}
          </group>
        );
      })}
    </>
  );
}

export function Village() {
  const L = useRegion();
  return (
    <group>
      {L.buildings.map((b) => (
        <Building key={b.id} b={b} />
      ))}
      {L.props.map((p, i) => (
        <Prop key={i} p={p} />
      ))}
      <Bridge />
    </group>
  );
}
