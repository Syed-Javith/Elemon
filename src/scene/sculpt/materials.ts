// Materials for code-sculpted creatures: body (PBR + per-surface shader detail), eyes, eyelids, flame, sparks, aura.
import * as THREE from 'three';
import type { IrisSpec } from './types';

const NOISE_GLSL = /* glsl */ `
float sc_hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float sc_noise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(sc_hash(i), sc_hash(i + vec3(1,0,0)), f.x), mix(sc_hash(i + vec3(0,1,0)), sc_hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(sc_hash(i + vec3(0,0,1)), sc_hash(i + vec3(1,0,1)), f.x), mix(sc_hash(i + vec3(0,1,1)), sc_hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
vec3 sc_hash3(vec3 p) {
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
  return fract(sin(p) * 43758.5453);
}
// Cellular noise: (F1, F2) distances, for scales, shell plates and rock cracks.
vec2 sc_cell(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  float d1 = 8.0, d2 = 8.0;
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int q = -1; q <= 1; q++) {
    vec3 g = vec3(float(q), float(j), float(k));
    vec3 r = g + sc_hash3(i + g) - f;
    float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return vec2(sqrt(d1), sqrt(d2));
}`;

export interface BodyMaterialOptions {
  sheen: number;
  sheenColor: string;
  glowColor: string;
  clearcoat?: number;
  ghost?: { color: string; opacity: number };
}

export type BodyMaterial = THREE.MeshPhysicalMaterial & { userData: { uniforms: { uTime: { value: number } } } };

/**
 * Creature body material. Vertex colours carry the baked palette and AO; attributes carry roughness,
 * glow and surface weights (fur, scale, shell, rock, leaf, ghost). Each surface adds its own
 * procedural micro-detail. Standard `emissive`/`opacity` stay intact so hit flash, evolution glow
 * and faint fade keep working.
 */
export function createBodyMaterial(o: BodyMaterialOptions): BodyMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 1,
    metalness: 0,
    sheen: o.sheen,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(o.sheenColor),
    clearcoat: o.clearcoat ?? 0,
    clearcoatRoughness: 0.35,
    emissive: '#000000',
    transparent: !!o.ghost,
    depthWrite: !o.ghost,
  });
  const uniforms = {
    uTime: { value: 0 },
    uGlowColor: { value: new THREE.Color(o.glowColor) },
    uGhostColor: { value: new THREE.Color(o.ghost?.color ?? '#ffffff') },
    uGhostAlpha: { value: o.ghost?.opacity ?? 1 },
  };
  mat.userData.uniforms = uniforms;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aRough; attribute float aGlow; attribute vec3 aSurfA; attribute vec3 aSurfB;
varying float vRough; varying float vGlow; varying vec3 vRest; varying vec3 vSurfA; varying vec3 vSurfB;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vRough = aRough; vGlow = aGlow; vRest = position; vSurfA = aSurfA; vSurfB = aSurfB;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vRough; varying float vGlow; varying vec3 vRest; varying vec3 vSurfA; varying vec3 vSurfB;
uniform float uTime; uniform vec3 uGlowColor; uniform vec3 uGhostColor; uniform float uGhostAlpha;
${NOISE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float scBlotch = sc_noise(vRest * 9.0);
float scFine = sc_noise(vRest * 46.0 + 7.1);
diffuseColor.rgb *= 0.94 + 0.1 * scBlotch + 0.05 * (scFine - 0.5);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = clamp(vRough + (scFine - 0.5) * 0.1, 0.05, 1.0);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
float scGhost = vSurfB.z;
{
  float wFur = vSurfA.x, wScale = vSurfA.y, wShell = vSurfA.z, wRock = vSurfB.x, wLeaf = vSurfB.y;
  float hgt = 0.0;
  float shade = 1.0;
  if (wFur > 0.01) {
    vec3 fp = vRest * vec3(120.0, 55.0, 120.0);
    float fw = length(fwidth(fp));
    hgt += wFur * (sc_noise(fp) + 0.5 * sc_noise(fp * 2.1)) * 0.0012 * (1.0 - smoothstep(0.3, 0.9, fw)) * smoothstep(0.6, 0.85, vRough);
  }
  if (wScale > 0.01) {
    vec3 sp3 = vRest * 42.0;
    float fade = 1.0 - smoothstep(0.25, 0.7, length(fwidth(sp3)));
    vec2 c = sc_cell(sp3);
    float edge = smoothstep(0.0, 0.18, c.y - c.x);
    hgt += wScale * clamp(1.0 - c.x * 1.1, 0.0, 1.0) * edge * 0.0013 * fade;
    shade *= mix(1.0, 0.88 + 0.12 * edge, wScale * fade);
  }
  if (wShell > 0.01) {
    vec2 c = sc_cell(vRest * 16.0);
    float groove = smoothstep(0.0, 0.07, c.y - c.x);
    hgt += wShell * (groove * 0.7 + sin(c.x * 70.0) * 0.12) * 0.0022;
    shade *= mix(1.0, 0.7 + 0.3 * groove, wShell);
  }
  if (wRock > 0.01) {
    float n = sc_noise(vRest * 22.0) * 0.6 + sc_noise(vRest * 51.0) * 0.4;
    vec2 c = sc_cell(vRest * 11.0);
    float crack = 1.0 - smoothstep(0.0, 0.05, c.y - c.x);
    hgt += wRock * (n - crack * 0.9) * 0.0045;
    shade *= mix(1.0, 0.82 + 0.3 * n - crack * 0.4, wRock);
  }
  if (wLeaf > 0.01) {
    float v = abs(sc_noise(vRest * vec3(9.0, 42.0, 9.0)) - 0.5);
    float vein = 1.0 - smoothstep(0.0, 0.05, v);
    hgt -= wLeaf * vein * 0.0012;
    shade *= mix(1.0, 1.0 + 0.12 * vein, wLeaf);
  }
  diffuseColor.rgb *= shade;
  vec3 sp = -vViewPosition;
  vec3 sx = dFdx(sp), sy = dFdy(sp);
  vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1) * faceDirection;
  vec3 grad = sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2);
  normal = normalize(abs(det) * normal - grad);
}
float scFres = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0);
diffuseColor.a *= mix(1.0, uGhostAlpha + (1.0 - uGhostAlpha) * scFres, scGhost);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += uGlowColor * vGlow * (0.8 + 0.2 * sin(uTime * 9.0 + vRest.y * 40.0));
totalEmissiveRadiance += uGhostColor * scGhost * (0.25 + 1.3 * scFres) * (0.85 + 0.15 * sin(uTime * 2.0 + vRest.y * 8.0));
totalEmissiveRadiance += diffuseColor.rgb * vSurfB.y * 0.06;`);
  };
  mat.customProgramCacheKey = () => 'sculpt-body-v3';
  return mat as BodyMaterial;
}

// ---------------------------------------------------------------- eyes

const irisCache = new Map<string, THREE.CanvasTexture>();

/** Iris with fibres, limbal ring, pupil and catchlights. Planar-mapped onto the eye front. */
export function getIrisTexture(iris: IrisSpec): THREE.CanvasTexture {
  const key = JSON.stringify(iris);
  const cached = irisCache.get(key);
  if (cached) return cached;
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  const c = S / 2;
  g.fillStyle = '#2b130c';
  g.fillRect(0, 0, S, S);
  const R = S * 0.42;
  const grad = g.createRadialGradient(c, c, R * 0.1, c, c, R);
  grad.addColorStop(0, iris.inner);
  grad.addColorStop(0.35, iris.mid);
  grad.addColorStop(0.75, iris.mid);
  grad.addColorStop(1, iris.outer);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(c, c, R, 0, Math.PI * 2);
  g.fill();
  // fibres
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 160; i++) {
    const a = rnd() * Math.PI * 2;
    const r0 = R * (0.18 + rnd() * 0.2), r1 = R * (0.7 + rnd() * 0.3);
    g.strokeStyle = rnd() > 0.5 ? 'rgba(255,240,170,0.18)' : 'rgba(120,40,5,0.22)';
    g.lineWidth = 1 + rnd() * 1.5;
    g.beginPath();
    g.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
    g.lineTo(c + Math.cos(a + (rnd() - 0.5) * 0.15) * r1, c + Math.sin(a + (rnd() - 0.5) * 0.15) * r1);
    g.stroke();
  }
  // limbal ring
  g.strokeStyle = 'rgba(40,12,4,0.85)';
  g.lineWidth = S * 0.03;
  g.beginPath();
  g.arc(c, c, R - S * 0.012, 0, Math.PI * 2);
  g.stroke();
  // slit pupil with a soft edge
  g.save();
  g.filter = 'blur(1.5px)';
  g.fillStyle = '#050202';
  g.beginPath();
  if (iris.pupil === 'slit') g.ellipse(c, c, R * 0.13, R * 0.62, 0, 0, Math.PI * 2);
  else if (iris.pupil === 'round') g.arc(c, c, R * 0.42, 0, Math.PI * 2);
  else g.ellipse(c, c, R * 0.08, R * 0.3, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
  // catchlights
  const hl = (x: number, y: number, r: number, a: number) => {
    const h = g.createRadialGradient(x, y, 0, x, y, r);
    h.addColorStop(0, `rgba(255,255,255,${a})`);
    h.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = h;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  hl(c - R * 0.32, c - R * 0.36, R * 0.2, 0.95);
  hl(c + R * 0.3, c + R * 0.32, R * 0.08, 0.6);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  irisCache.set(key, tex);
  return tex;
}

const eyeGeoCache = new Map<number, THREE.SphereGeometry>();
/** Eyeball with UVs projected along +Z so the iris sits on the gaze axis. */
export function getEyeGeometry(r: number): THREE.SphereGeometry {
  let geo = eyeGeoCache.get(r);
  if (geo) return geo;
  geo = new THREE.SphereGeometry(r, 40, 28);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const front = p.getZ(i) > 0;
    uv.setXY(i, front ? 0.5 + p.getX(i) / (2 * r) : 0.02, front ? 0.5 + p.getY(i) / (2 * r) : 0.02);
  }
  uv.needsUpdate = true;
  eyeGeoCache.set(r, geo);
  return geo;
}

const lidGeoCache = new Map<number, THREE.SphereGeometry>();
/** Upper eyelid: a cap around +Y, rotated about X to blink. */
export function getLidGeometry(r: number): THREE.SphereGeometry {
  let geo = lidGeoCache.get(r);
  if (!geo) {
    geo = new THREE.SphereGeometry(r * 1.09, 32, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
    lidGeoCache.set(r, geo);
  }
  return geo;
}

export function createEyeMaterial(iris: IrisSpec): THREE.MeshPhysicalMaterial {
  const tex = getIrisTexture(iris);
  return new THREE.MeshPhysicalMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: '#ffffff',
    emissiveIntensity: iris.pupil === 'glow' ? 1.6 : 0.22,
    toneMapped: iris.pupil !== 'glow',
    roughness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    ior: 1.4,
  });
}

export function createLidMaterial(color: string): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide });
}

// ---------------------------------------------------------------- flame

let flameGeo: THREE.LatheGeometry | null = null;
export const FLAME_HEIGHT = 0.24;
/** Teardrop flame body, base at y = 0. */
export function getFlameGeometry(): THREE.LatheGeometry {
  if (flameGeo) return flameGeo;
  const pts: THREE.Vector2[] = [];
  const N = 24, R = 0.065;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const r = t < 0.28 ? R * Math.sin(((t / 0.28) * Math.PI) / 2) : R * Math.pow(1 - (t - 0.28) / 0.72, 1.4);
    pts.push(new THREE.Vector2(Math.max(r, 0.0005), t * FLAME_HEIGHT - 0.02));
  }
  flameGeo = new THREE.LatheGeometry(pts, 28);
  return flameGeo;
}

export function createFlameMaterial(core: string, edge: string, tip: string, intensity: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uCore: { value: new THREE.Color(core) },
      uEdge: { value: new THREE.Color(edge) },
      uTip: { value: new THREE.Color(tip) },
      uIntensity: { value: intensity },
      uHeight: { value: FLAME_HEIGHT },
    },
    vertexShader: /* glsl */ `
      uniform float uTime; uniform float uHeight;
      varying float vH; varying vec3 vN; varying vec3 vV;
      void main() {
        vec3 p = position;
        float h = clamp(p.y / uHeight, 0.0, 1.0);
        float sway = sin(uTime * 9.0 + h * 6.0) * 0.6 + sin(uTime * 14.3 + h * 11.0) * 0.3;
        p.x += sway * h * h * 0.035;
        p.z += cos(uTime * 7.7 + h * 8.0) * h * h * 0.03;
        p.xz *= 1.0 + 0.14 * sin(uTime * 21.0 + h * 5.0);
        p.y *= 1.0 + 0.1 * sin(uTime * 17.0);
        vH = h;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vV = -mv.xyz;
        vN = normalMatrix * normal;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uCore; uniform vec3 uEdge; uniform vec3 uTip; uniform float uOpacity; uniform float uIntensity;
      varying float vH; varying vec3 vN; varying vec3 vV;
      void main() {
        float f = abs(dot(normalize(vN), normalize(vV)));
        vec3 col = mix(uEdge, uCore, pow(f, 1.6));
        col = mix(col, uTip, smoothstep(0.45, 1.0, vH) * 0.7);
        float a = pow(f, 1.3) * (1.0 - smoothstep(0.5, 1.0, vH)) * smoothstep(0.0, 0.12, vH + 0.05) * uOpacity;
        gl_FragColor = vec4(col * uIntensity * a, a);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}

// ---------------------------------------------------------------- sparks (electric) and aura (ghost)

export function createSparkMaterial(color: string): THREE.LineBasicMaterial {
  return new THREE.LineBasicMaterial({ color: new THREE.Color(color).multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
}

/** Rebuild jagged arcs inside a sphere of `radius` (call every few frames). */
export function updateSparkGeometry(geo: THREE.BufferGeometry, radius: number, seed: number) {
  const BOLTS = 3, SEGS = 6;
  const pos = new Float32Array(BOLTS * SEGS * 2 * 3);
  let s = Math.floor(Math.abs(seed) * 9973) % 2147483646 || 1;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
  let k = 0;
  for (let b = 0; b < BOLTS; b++) {
    let x = rnd() * radius * 0.3, y = rnd() * radius * 0.3, z = rnd() * radius * 0.3;
    const dx = rnd(), dy = rnd() * 0.6 + 0.4, dz = rnd();
    for (let i = 0; i < SEGS; i++) {
      const nx = x + (dx + rnd() * 0.8) * radius * 0.28, ny = y + (dy + rnd() * 0.8) * radius * 0.28, nz = z + (dz + rnd() * 0.8) * radius * 0.28;
      pos.set([x, y, z, nx, ny, nz], k);
      k += 6;
      x = nx; y = ny; z = nz;
    }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.computeBoundingSphere();
}

export function createAuraMaterial(color: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uTime: { value: 0 }, uOpacity: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; uniform float uTime;
      void main() {
        vec3 p = position * (1.0 + 0.04 * sin(uTime * 3.0 + position.y * 9.0));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vV = -mv.xyz; vN = normalMatrix * normal;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uOpacity; varying vec3 vN; varying vec3 vV;
      void main() {
        float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        float a = pow(f, 3.0) * 0.6 * uOpacity;
        gl_FragColor = vec4(uColor * 1.8 * a, a);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    side: THREE.BackSide,
  });
}
