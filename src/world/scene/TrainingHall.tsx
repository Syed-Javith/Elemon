// Training Center interior: practice ring with the three AI trainers, Coach Marla's counter, the target
// practice rigs, the simulator terminal and the challenge board. Origin at the hall centre, door on +z.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TRAINING_HALL } from '../meadow';
import { labelTexture } from './labels';
import { Atmos } from './FieldBackdrop';
import { season } from '../../season'; // season
import { HallDecorations } from '../../season/Decorations'; // season

const HX = TRAINING_HALL.halfX, HZ = TRAINING_HALL.halfZ, WALL_H = 6.5;

function Label({ text, pos, w = 3, rot = 0, bg = '#2a3a5a' }: { text: string; pos: [number, number, number]; w?: number; rot?: number; bg?: string }) {
  const tex = useMemo(() => labelTexture(text, { bg, fg: '#fff', border: '#ffffff' }), [text, bg]);
  return (
    <mesh position={pos} rotation-y={rot}>
      <planeGeometry args={[w, w / 4]} />
      <meshStandardMaterial map={tex} roughness={0.6} />
    </mesh>
  );
}

function Dummy({ x, z, color }: { x: number; z: number; color: string }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.z = Math.sin(clock.elapsedTime * 1.3 + x) * 0.04;
  });
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.55, 0.65, 0.2, 16]} />
        <meshStandardMaterial color="#4a4a52" metalness={0.5} roughness={0.4} />
      </mesh>
      <group ref={ref}>
        <mesh position={[0, 0.9, 0]} castShadow>
          <cylinderGeometry args={[0.08, 0.08, 1.4, 8]} />
          <meshStandardMaterial color="#6a6a72" metalness={0.6} roughness={0.4} />
        </mesh>
        <mesh position={[0, 1.55, 0]} castShadow>
          <capsuleGeometry args={[0.38, 0.6, 6, 14]} />
          <meshStandardMaterial color={color} roughness={0.75} />
        </mesh>
        <mesh position={[0, 1.65, 0.36]}>
          <ringGeometry args={[0.12, 0.22, 20]} />
          <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.3} />
        </mesh>
        <mesh position={[0, 1.65, 0.37]}>
          <circleGeometry args={[0.07, 16]} />
          <meshStandardMaterial color="#e8463a" emissive="#e8463a" emissiveIntensity={0.5} />
        </mesh>
      </group>
    </group>
  );
}

function Terminal() {
  const screen = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    if (screen.current) screen.current.emissiveIntensity = 0.8 + Math.sin(clock.elapsedTime * 3) * 0.15;
  });
  return (
    <group position={[12.4, 0, 3.5]} rotation-y={-Math.PI / 2}>
      <mesh position={[0, 0.6, 0]} castShadow>
        <boxGeometry args={[1.4, 1.2, 0.8]} />
        <meshStandardMaterial color="#3a3a5a" metalness={0.4} roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.65, -0.1]} rotation-x={-0.25} castShadow>
        <boxGeometry args={[1.5, 1.0, 0.12]} />
        <meshStandardMaterial color="#2a2a3a" metalness={0.4} roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.66, -0.03]} rotation-x={-0.25}>
        <planeGeometry args={[1.3, 0.8]} />
        <meshStandardMaterial ref={screen} color="#3ad8c8" emissive="#3ad8c8" emissiveIntensity={0.8} />
      </mesh>
      <Label text="SIMULATOR" pos={[0, 2.5, -0.1]} w={1.8} bg="#5a4ab8" />
    </group>
  );
}

export function TrainingHall() {
  const floorTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    g.fillStyle = '#d8c8a8';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#d0bf9c' : '#dccdb0';
      g.fillRect(0, i * 32, 256, 30);
    }
    g.strokeStyle = 'rgba(90,60,30,0.25)';
    for (let i = 0; i < 8; i++) {
      g.beginPath();
      g.moveTo(((i * 97) % 256), i * 32);
      g.lineTo(((i * 97) % 256), i * 32 + 32);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(6, 5);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);

  return (
    <group>
      <Atmos bg="#2a2a32" fog="#3a3a44" near={30} far={70} />
      <ambientLight intensity={0.55} color="#fff4e8" />
      <hemisphereLight args={['#fff8f0', '#8a7a6a', 0.6]} />
      <directionalLight position={[4, 12, 6]} intensity={1.6} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-16} shadow-camera-right={16} shadow-camera-top={14} shadow-camera-bottom={-14} shadow-bias={-0.0005} />
      {[[-7, -2], [7, -2], [0, 6]].map(([x, z], i) => (
        <pointLight key={i} position={[x, 5.6, z]} intensity={18} distance={18} color="#fff0d8" />
      ))}

      {/* floor and walls */}
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[HX * 2, HZ * 2]} />
        <meshStandardMaterial map={floorTex} roughness={0.55} />
      </mesh>
      {([[0, -HZ, 0, HX * 2], [0, HZ, Math.PI, HX * 2], [-HX, 0, Math.PI / 2, HZ * 2], [HX, 0, -Math.PI / 2, HZ * 2]] as const).map(([x, z, r, w], i) => (
        <group key={i} position={[x, 0, z]} rotation-y={r}>
          <mesh position={[0, WALL_H / 2, 0]} receiveShadow>
            <planeGeometry args={[w, WALL_H]} />
            <meshStandardMaterial color="#f4ece0" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.6, 0.02]}>
            <planeGeometry args={[w, 1.2]} />
            <meshStandardMaterial color="#e8564a" roughness={0.8} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, WALL_H, 0]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[HX * 2, HZ * 2]} />
        <meshStandardMaterial color="#e8e0d4" roughness={0.9} />
      </mesh>
      {/* ceiling light panels */}
      {[-8, 0, 8].map((x) => (
        <mesh key={x} position={[x, WALL_H - 0.02, 0]} rotation-x={Math.PI / 2}>
          <planeGeometry args={[3, 12]} />
          <meshStandardMaterial color="#ffffff" emissive="#fff8e8" emissiveIntensity={0.9} />
        </mesh>
      ))}

      {/* practice ring (left) */}
      <group position={[-7, 0.01, -2]}>
        <mesh rotation-x={-Math.PI / 2} receiveShadow>
          <circleGeometry args={[5, 48]} />
          <meshStandardMaterial color="#6ab04a" roughness={0.9} />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.01, 0]}>
          <ringGeometry args={[4.7, 5, 48]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.01, 0]}>
          <ringGeometry args={[0.9, 1.1, 32]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
      </group>
      <Label text="PRACTICE MATCHES" pos={[-7, 4.4, -HZ + 0.05]} w={5} bg="#3a8a4a" />

      {/* counter (Coach Marla) */}
      <mesh position={[0, 0.55, -8.2]} castShadow receiveShadow>
        <boxGeometry args={[8, 1.1, 1]} />
        <meshStandardMaterial color="#e8564a" roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.12, -8.2]}>
        <boxGeometry args={[8.2, 0.08, 1.2]} />
        <meshStandardMaterial color="#f4f4f4" roughness={0.4} />
      </mesh>
      {/* healing machine behind the counter */}
      <group position={[2.5, 0, -10.6]}>
        <mesh position={[0, 1, 0]} castShadow>
          <boxGeometry args={[2, 2, 0.9]} />
          <meshStandardMaterial color="#f4f4f4" roughness={0.4} />
        </mesh>
        {[-0.5, 0, 0.5].map((x) => (
          <mesh key={x} position={[x, 2.1, 0]}>
            <sphereGeometry args={[0.2, 16, 12]} />
            <meshStandardMaterial color="#ff8a8a" emissive="#ff4a4a" emissiveIntensity={0.6} />
          </mesh>
        ))}
      </group>
      <Label text="TRAINING CENTER" pos={[0, 4.6, -HZ + 0.05]} w={6} bg="#e8564a" />

      {/* target practice (right) */}
      <mesh position={[8, 0.005, -6.5]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[8, 4]} />
        <meshStandardMaterial color="#c8b088" roughness={0.9} />
      </mesh>
      <Dummy x={5.5} z={-6.5} color="#e8a83a" />
      <Dummy x={8} z={-6.5} color="#d86a4a" />
      <Dummy x={10.5} z={-6.5} color="#5a8ad8" />
      <Label text="TARGET PRACTICE" pos={[8, 4.4, -HZ + 0.05]} w={5} bg="#c8783a" />

      <Terminal />
      <HallDecorations halfX={HX} halfZ={HZ} /> {/* season */}

      {/* challenge board by the door */}
      <group position={[6, 0, HZ - 0.2]} rotation-y={Math.PI}>
        <mesh position={[0, 2, 0]} castShadow>
          <boxGeometry args={[3.2, 2.2, 0.12]} />
          <meshStandardMaterial color="#6a4a30" roughness={0.9} />
        </mesh>
        <mesh position={[0, 2, 0.07]}>
          <planeGeometry args={[2.9, 1.9]} />
          <meshStandardMaterial color="#e8d8b8" roughness={0.9} />
        </mesh>
        {[[-0.8, 2.4], [0.6, 2.5], [-0.4, 1.6], [0.9, 1.7]].map(([x, y], i) => (
          <mesh key={i} position={[x, y, 0.08]} rotation-z={(i - 1.5) * 0.06}>
            <planeGeometry args={[0.9, 0.6]} />
            <meshStandardMaterial color={['#ffffff', '#fff0a8', '#ffd8d8', '#d8f0ff'][i]} />
          </mesh>
        ))}
        <Label text="CHALLENGES" pos={[0, 3.45, 0.07]} w={2.4} bg="#8a4ab8" />
      </group>

      {/* door */}
      <mesh position={[0, 1.5, HZ - 0.03]} rotation-y={Math.PI}>
        <planeGeometry args={[2.6, 3]} />
        <meshStandardMaterial color="#9ad0f0" emissive="#bfe6ff" emissiveIntensity={0.7} />
      </mesh>
      <mesh position={[0, 0.01, HZ - 1.2]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[3, 1.6]} />
        <meshStandardMaterial color="#c83a3a" roughness={0.9} />
      </mesh>
      <Label text="EXIT" pos={[0, 3.4, HZ - 0.05]} w={1.4} rot={Math.PI} bg="#3a8a4a" />

      {/* plants + bench */}
      {[[-12.5, 8.5], [12.5, 8.5]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 0.35, 0]} castShadow>
            <cylinderGeometry args={[0.45, 0.35, 0.7, 12]} />
            <meshStandardMaterial color="#c8783a" />
          </mesh>
          {!season && ( // season: little decorated trees stand in these pots instead
            <mesh position={[0, 1.2, 0]} castShadow>
              <icosahedronGeometry args={[0.75, 1]} />
              <meshStandardMaterial color="#4a9a3a" flatShading />
            </mesh>
          )}
        </group>
      ))}
      <mesh position={[-10, 0.45, 9.2]} castShadow>
        <boxGeometry args={[4, 0.15, 1]} />
        <meshStandardMaterial color="#8a6440" />
      </mesh>
    </group>
  );
}
