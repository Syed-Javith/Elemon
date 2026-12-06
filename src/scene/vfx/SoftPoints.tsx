import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

export interface ParticleOut {
  x: number;
  y: number;
  z: number;
  size: number; // world units
  alpha: number;
}

const vert = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  uniform float uScale;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uScale / max(0.1, -mv.z);
    gl_Position = projectionMatrix * mv;
    vAlpha = aAlpha;
  }
`;

const frag = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uCore;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    vec3 col = mix(uColor, uCore, smoothstep(0.25, 0.0, d));
    gl_FragColor = vec4(col * 1.6, a * vAlpha);
  }
`;

/**
 * Stateless additive particle field: `update(i, out)` is called for every particle every frame,
 * so effects are pure functions of time (easy to pause for hit-stop).
 */
export function SoftPoints({
  count,
  color,
  core = '#ffffff',
  update,
  blending = THREE.AdditiveBlending,
}: {
  count: number;
  color: string;
  core?: string;
  update: (i: number, out: ParticleOut) => void;
  blending?: THREE.Blending;
}) {
  const geo = useRef<THREE.BufferGeometry>(null);
  const { size, camera } = useThree();
  const arrays = useMemo(
    () => ({ pos: new Float32Array(count * 3), size: new Float32Array(count), alpha: new Float32Array(count) }),
    [count],
  );
  const uniforms = useMemo(
    () => ({ uScale: { value: 600 }, uColor: { value: new THREE.Color(color) }, uCore: { value: new THREE.Color(core) } }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  uniforms.uColor.value.set(color);
  uniforms.uCore.value.set(core);
  const out = useMemo<ParticleOut>(() => ({ x: 0, y: 0, z: 0, size: 0, alpha: 0 }), []);

  useFrame(() => {
    const fov = (camera as THREE.PerspectiveCamera).fov ?? 45;
    uniforms.uScale.value = (size.height * Math.min(2, window.devicePixelRatio)) / (2 * Math.tan((fov * Math.PI) / 360));
    for (let i = 0; i < count; i++) {
      out.alpha = 0;
      out.size = 0;
      update(i, out);
      arrays.pos[i * 3] = out.x;
      arrays.pos[i * 3 + 1] = out.y;
      arrays.pos[i * 3 + 2] = out.z;
      arrays.size[i] = out.size;
      arrays.alpha[i] = Math.max(0, Math.min(1, out.alpha));
    }
    const g = geo.current;
    if (!g) return;
    (g.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (g.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
    (g.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
  });

  return (
    <points frustumCulled={false}>
      <bufferGeometry ref={geo}>
        <bufferAttribute attach="attributes-position" args={[arrays.pos, 3]} />
        <bufferAttribute attach="attributes-aSize" args={[arrays.size, 1]} />
        <bufferAttribute attach="attributes-aAlpha" args={[arrays.alpha, 1]} />
      </bufferGeometry>
      <shaderMaterial vertexShader={vert} fragmentShader={frag} uniforms={uniforms} transparent depthWrite={false} blending={blending} />
    </points>
  );
}

/** Deterministic pseudo-random in [0,1) for particle i and channel k. */
export function hash(i: number, k = 0): number {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
}
