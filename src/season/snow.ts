// Snow that settles on upward-facing surfaces, and the frozen pond surface. Both patch standard materials.
import * as THREE from 'three';
import { season } from './index';

/** Adds settled snow to a material while a season is on. Keeps any shader patch the material already has. */
export function snowCapped<M extends THREE.Material>(m: M, amount = 1): M {
  if (!season || m.userData.snow) return m;
  m.userData.snow = true;
  const prev = m.onBeforeCompile;
  const key = m.customProgramCacheKey.call(m);
  m.onBeforeCompile = (sh, r) => {
    prev.call(m, sh, r);
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
      {
        float up = inverseTransformDirection(normal, viewMatrix).y;
        // patchy edges: world position from the view-space one
        vec3 wp = cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz;
        float patchy = sin(wp.x * 2.3 + sin(wp.z * 1.9 + wp.y * 2.7) * 1.4) * sin(wp.z * 2.6 + wp.y * 1.7) * 0.16 + sin(wp.x * 7.1 + wp.y * 5.3) * sin(wp.z * 6.4) * 0.07;
        float k = smoothstep(0.4, 0.62, up + patchy) * ${amount.toFixed(2)};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.56, 0.66, 0.80), k);
        roughnessFactor = mix(roughnessFactor, 0.92, k);
        metalnessFactor *= 1.0 - k;
      }`,
    );
  };
  m.customProgramCacheKey = () => `${key}-snow${amount.toFixed(2)}`;
  return m;
}

/** The same, as a ref for materials written in JSX: `<meshStandardMaterial ref={snowRef} />`. */
export function snowRef(m: THREE.Material | null) {
  if (m) snowCapped(m);
}

/** Frozen water: pale, glossy, with drifted snow and fine cracks. */
export function iceMaterial(_flow: number, liquid: { color: string; opacity: number }) {
  const m = new THREE.MeshStandardMaterial({ color: liquid.color, roughness: 0.16, metalness: 0.05, transparent: true, opacity: liquid.opacity });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vIce;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvIce = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vIce;
        vec2 iHash(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
        // distance to the nearest cell border: the crack lines
        float iCrack(vec2 x) {
          vec2 n = floor(x), f = fract(x), mr = vec2(0.0);
          float md = 8.0;
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j)), r = g + iHash(n + g) - f;
            float d = dot(r, r);
            if (d < md) { md = d; mr = r; }
          }
          md = 8.0;
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j)), r = g + iHash(n + g) - f;
            if (dot(mr - r, mr - r) > 0.0001) md = min(md, dot(0.5 * (mr + r), normalize(r - mr)));
          }
          return md;
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float crack = 1.0 - smoothstep(0.0, 0.035, iCrack(vIce.xz * 0.42));
        float drift = smoothstep(0.1, 0.9, sin(vIce.x * 0.5 + sin(vIce.z * 0.7) * 1.3) * 0.5 + sin(vIce.z * 0.45 + 1.7) * 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6, 0.7, 0.82), max(crack * 0.75, drift * 0.6));`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.9, drift * 0.8);');
  };
  return m;
}
