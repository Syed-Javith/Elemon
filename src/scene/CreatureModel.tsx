import { Component, memo, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { getSpecies, speciesHeight } from '../data/species';
import type { Side } from '../engine/turn';
import { gameClock } from '../store/cameraStore';
import { evoState, useFx, type AnimName } from '../store/fxStore';
import { ProceduralCreature } from './procedural/ProceduralCreature';
import { SculptedCreature } from './sculpt/SculptedCreature';
import { hasSculpt } from './sculpt/sculpts';
import {
  CLIP_KEYS,
  clipForAnim,
  computeModelTransform,
  DRACO_PATH,
  findRootBoneName,
  loadModelRegistry,
  lockRootMotion,
  markModelFailed,
  resolveClips,
  setModelPreloader,
  useModelConfig,
  type ClipKey,
  type ModelConfig,
  type Vec3,
} from './modelRegistry';

// ---------- optional GLB models (user-supplied, see public/models/manifest.json) ----------
// The registry fetches the manifest once; every configured GLB is preloaded into drei's cache.
setModelPreloader((url) => useGLTF.preload(url, DRACO_PATH));
void loadModelRegistry();

type AnimRef = React.RefObject<{ name: AnimName; t: number }>;

class ModelBoundary extends Component<{ speciesId: string; kind: 'glb' | 'sculpt'; fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.warn(`[CreatureModel] ${this.props.kind === 'glb' ? 'GLB' : 'Sculpted model'} for "${this.props.speciesId}" failed, falling back`, err);
    if (this.props.kind === 'glb') markModelFailed(this.props.speciesId);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

const FADE = 0.15;
const HOVER_LIFT = 0.4; // matches the +0.4 hover allowance in baseSpeciesHeight
const ONE_SHOTS = new Set<ClipKey>(['attack', 'special', 'hit', 'faint', 'enter']);

type Controller = {
  actions: Partial<Record<ClipKey, THREE.AnimationAction>>;
  current: THREE.AnimationAction | null;
  currentKey: ClipKey | null;
};

/** Cross-fade to `key`. One-shots play once and clamp; at most two actions ever blend. */
function playClip(c: Controller, key: ClipKey | null) {
  const next = key ? c.actions[key] : undefined;
  if (!key || !next) return;
  const prev = c.current;
  const once = ONE_SHOTS.has(key);
  if (prev === next && !once) return;
  next.reset();
  next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
  next.clampWhenFinished = once;
  next.play();
  if (prev && prev !== next) next.crossFadeFrom(prev, FADE, false);
  else if (!prev) next.fadeIn(FADE);
  for (const a of Object.values(c.actions)) if (a && a !== next && a !== prev) a.stop();
  c.current = next;
  c.currentKey = key;
}

const GlbCreature = memo(function GlbCreature({ config, animRef }: { config: ModelConfig; animRef: AnimRef }) {
  const gltf = useGLTF(config.url, DRACO_PATH);
  const hover = !!getSpecies(config.speciesId).look.hover;
  const idleRig = useRef<THREE.Group>(null);

  // Clone, scale, isolate materials and prepare clips once per (gltf, config).
  const model = useMemo(() => {
    const scene = skeletonClone(gltf.scene) as THREE.Group;
    const resolved = resolveClips(
      gltf.animations.map((c) => c.name),
      config.clips,
    );
    const hasIdleClip = !!resolved.idle;
    const proceduralHover = !hasIdleClip && hover;
    const total = config.height ?? speciesHeight(config.speciesId);
    const targetHeight = proceduralHover ? Math.max(0.2, total - HOVER_LIFT) : total;

    scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(scene, true);
    const tf = computeModelTransform({ min: box.min.toArray() as Vec3, max: box.max.toArray() as Vec3 }, targetHeight, config);
    scene.scale.setScalar(tf.scale);
    scene.position.set(...tf.position);

    const materials: THREE.Material[] = [];
    const own = (m: THREE.Material) => {
      const c = m.clone();
      materials.push(c);
      return c;
    };
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      // Own the materials so tint/glow/fade never leak across instances. Textures stay shared with the cache.
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(own) : own(mesh.material);
    });

    const rootBone = config.rootMotion ? null : findRootBoneName(scene);
    const clips: Partial<Record<ClipKey, THREE.AnimationClip>> = {};
    for (const k of CLIP_KEYS) {
      const clip = resolved[k] ? gltf.animations.find((c) => c.name === resolved[k]) : undefined;
      if (clip) clips[k] = config.rootMotion ? clip : lockRootMotion(clip, rootBone);
    }
    return { scene, tf, materials, clips, hasIdleClip, proceduralHover };
  }, [gltf, config, hover]);

  // Manual mixer driven by gameClock: hit-stop freezes skeletal animation like everything else.
  const mixer = useMemo(() => new THREE.AnimationMixer(model.scene), [model.scene]);
  const ctl = useRef<Controller>({ actions: {}, current: null, currentKey: null });
  const lastAnimT = useRef<number | null>(null);
  const lastClock = useRef<number | null>(null);

  useEffect(() => {
    const c = ctl.current;
    c.actions = {};
    c.current = null;
    c.currentKey = null;
    for (const k of CLIP_KEYS) {
      const clip = model.clips[k];
      if (clip) c.actions[k] = mixer.clipAction(clip);
    }
    playClip(c, 'idle');

    const onFinished = (e: { action: THREE.AnimationAction }) => {
      if (e.action !== c.current || c.currentKey === 'faint') return;
      if (c.actions.idle) playClip(c, 'idle');
      else {
        e.action.fadeOut(FADE);
        c.current = null;
        c.currentKey = null;
      }
    };
    const listener = onFinished as unknown as Parameters<typeof mixer.addEventListener>[1];
    mixer.addEventListener('finished', listener);
    return () => {
      mixer.removeEventListener('finished', listener);
      mixer.stopAllAction();
      mixer.uncacheRoot(model.scene);
      c.actions = {};
      c.current = null;
      c.currentKey = null;
    };
  }, [mixer, model]);

  // The cloned materials belong to this instance: free them on unmount.
  useEffect(() => () => model.materials.forEach((m) => m.dispose()), [model]);

  useFrame(() => {
    const t = gameClock.t;
    const dt = lastClock.current === null ? 0 : Math.max(0, Math.min(t - lastClock.current, 0.1));
    lastClock.current = t;

    const a = animRef.current;
    if (a && a.t !== lastAnimT.current) {
      // A model that finishes loading late should not replay a stale one-shot.
      const stale = lastAnimT.current === null && t - a.t > 1.5;
      lastAnimT.current = a.t;
      if (!stale) playClip(ctl.current, clipForAnim(a.name, (k) => !!ctl.current.actions[k]));
    }
    mixer.update(dt);

    // Procedural breathing (and hover for floaty species) when the model has no idle clip.
    const rig = idleRig.current;
    if (rig && !model.hasIdleClip) {
      const b = Math.sin(t * 2.2);
      rig.scale.set(1 - b * 0.012, 1 + b * 0.025, 1 - b * 0.012);
      rig.position.y = model.proceduralHover ? HOVER_LIFT * 0.75 + Math.sin(t * 1.7) * 0.1 : 0;
    }
  });

  return (
    <group position={model.tf.offset} rotation-y={model.tf.rotationY}>
      <group ref={idleRig}>
        <primitive object={model.scene} />
      </group>
    </group>
  );
});

const SpeciesModel = memo(function SpeciesModel({ speciesId, animRef, seed }: { speciesId: string; animRef: AnimRef; seed: number }) {
  const config = useModelConfig(speciesId);
  // Priority: user GLB → code-sculpted model → primitive procedural creature (always the last resort).
  const primitive = <ProceduralCreature look={getSpecies(speciesId).look} seed={seed} />;
  const fallback = hasSculpt(speciesId) ? (
    <ModelBoundary speciesId={speciesId} kind="sculpt" fallback={primitive}>
      <Suspense fallback={primitive}>
        <SculptedCreature speciesId={speciesId} animRef={animRef} seed={seed} />
      </Suspense>
    </ModelBoundary>
  ) : (
    primitive
  );
  if (!config) return fallback;
  return (
    <ModelBoundary key={config.url} speciesId={speciesId} kind="glb" fallback={fallback}>
      <Suspense fallback={fallback}>
        <GlbCreature config={config} animRef={animRef} />
      </Suspense>
    </ModelBoundary>
  );
});

// ---------- tint helper (hit flash, evolution glow, faint fade) ----------
const tmpColor = new THREE.Color();
const WHITE = new THREE.Color('#ffffff');
const RED = new THREE.Color('#ff2a2a');

interface MatOrig {
  emissive: THREE.Color | null;
  ei: number;
  opacity: number;
  transparent: boolean;
  color: THREE.Color | null;
}

type Tintable = THREE.Material & { emissive?: THREE.Color; emissiveIntensity?: number; color?: THREE.Color };

function applyTint(root: THREE.Object3D, tint: THREE.Color, amount: number, intensity: number, opacity: number, whiten: number) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const mat = m as Tintable;
      let orig = mat.userData.orig as MatOrig | undefined;
      if (!orig) {
        orig = {
          emissive: mat.emissive ? mat.emissive.clone() : null,
          ei: mat.emissiveIntensity ?? 1,
          opacity: mat.opacity,
          transparent: mat.transparent,
          color: mat.color ? mat.color.clone() : null,
        };
        mat.userData.orig = orig;
      }
      if (mat.emissive && orig.emissive) {
        tmpColor.copy(orig.emissive).lerp(tint, amount);
        mat.emissive.copy(tmpColor);
        mat.emissiveIntensity = orig.ei + (intensity - orig.ei) * amount;
      }
      if (mat.color && orig.color) mat.color.copy(orig.color).lerp(WHITE, whiten);
      // Opacity works on every material, including unlit ones without emissive.
      const op = orig.opacity * opacity;
      const wantTransparent = orig.transparent || op < 0.999;
      if (mat.transparent !== wantTransparent) {
        mat.transparent = wantTransparent;
        mat.needsUpdate = true;
      }
      mat.opacity = op;
    }
  });
}

const easeOutBack = (x: number) => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

export interface CreatureActorProps {
  speciesId: string;
  position: THREE.Vector3;
  lookAt?: THREE.Vector3 | null;
  side?: Side;
  hidden?: boolean;
  evo?: { from: string; to: string } | null;
  nameplate?: ReactNode;
  hop?: boolean;
  spin?: boolean;
  seed?: number;
}

export function CreatureActor({ speciesId, position, lookAt, side, hidden, evo, nameplate, hop, spin, seed = 0 }: CreatureActorProps) {
  const outer = useRef<THREE.Group>(null);
  const action = useRef<THREE.Group>(null);
  const modelA = useRef<THREE.Group>(null);
  const modelB = useRef<THREE.Group>(null);
  const animRef = useRef<{ name: AnimName; t: number }>({ name: 'idle', t: -10 });
  const tintWasNeutral = useRef(false);
  const sideAnim = useFx((s) => (side ? s.anims[side] : null));
  if (sideAnim) animRef.current = sideAnim;
  // A GLB that moves itself (rootMotion) gets no procedural lunge.
  const rootMotion = useModelConfig(speciesId)?.rootMotion ?? false;
  const h = speciesHeight(evo ? (evoState.showNew ? evo.to : evo.from) : speciesId);

  useFrame(() => {
    const o = outer.current;
    const a = action.current;
    if (!o || !a) return;
    o.position.copy(position);
    if (lookAt) o.rotation.y = Math.atan2(lookAt.x - position.x, lookAt.z - position.z);
    if (spin) o.rotation.y = gameClock.t * 0.6 + seed;

    const t = gameClock.t;
    const { name, t: t0 } = animRef.current;
    const dt = t - t0;
    let z = 0,
      y = 0,
      x = 0,
      rx = 0,
      rz = 0,
      s = 1,
      tintAmt = 0,
      tintI = 0,
      opacity = 1,
      whiten = 0;
    const tint = RED;
    let tintColor = tint;

    switch (name) {
      case 'enter': {
        const p = clamp01(dt / 0.55);
        s = Math.max(0.001, easeOutBack(p));
        tintColor = WHITE;
        tintAmt = 1 - p;
        tintI = 3;
        whiten = 1 - p;
        break;
      }
      case 'attack': {
        const p = clamp01(dt / 0.6);
        const lunge = p < 0.4 ? Math.sin((p / 0.4) * Math.PI * 0.5) : Math.cos(((p - 0.4) / 0.6) * Math.PI * 0.5);
        z = rootMotion ? 0 : lunge * 1.9;
        y = Math.sin(p * Math.PI) * 0.25;
        rx = lunge * 0.25;
        break;
      }
      case 'special': {
        const p = clamp01(dt / 0.7);
        y = Math.sin(p * Math.PI) * 0.3;
        rx = -Math.sin(p * Math.PI) * 0.25;
        z = -Math.sin(p * Math.PI) * 0.2;
        break;
      }
      case 'buff': {
        const p = clamp01(dt / 0.6);
        y = Math.abs(Math.sin(p * Math.PI * 2)) * 0.25;
        break;
      }
      case 'hit': {
        const p = clamp01(dt / 0.5);
        const decay = 1 - p;
        z = -Math.sin(p * Math.PI) * 0.35;
        x = Math.sin(dt * 60) * 0.06 * decay;
        rx = -Math.sin(p * Math.PI) * 0.15;
        tintAmt = Math.floor(dt * 14) % 2 === 0 ? decay : decay * 0.3;
        tintI = 1.6;
        opacity = Math.floor(dt * 18) % 2 === 0 || p > 0.6 ? 1 : 0.35;
        break;
      }
      case 'dodge': {
        const p = clamp01(dt / 0.45);
        x = Math.sin(p * Math.PI) * 0.7;
        break;
      }
      case 'faint': {
        const p = clamp01(dt / 0.9);
        y = -p * p * 0.9;
        rz = p * 1.1;
        opacity = 1 - p;
        s = 1 - p * 0.2;
        break;
      }
    }

    if (hop) y += Math.abs(Math.sin(t * 6)) * 0.18;

    // Evolution glow overrides other tints.
    if (evo && evoState.active) {
      tintColor = WHITE;
      tintAmt = Math.max(tintAmt, evoState.glow);
      tintI = 3.5;
      whiten = Math.max(whiten, evoState.glow);
      const pulse = evoState.pulse > 0 && evoState.pulse < 1 ? 1 + Math.sin(t * 20) * 0.04 : 1;
      s *= pulse;
    }

    a.position.set(x, y, z);
    a.rotation.set(rx, 0, rz);
    a.scale.setScalar(s);
    a.visible = !hidden && !(name === 'faint' && dt > 0.95);

    if (modelA.current && modelB.current && evo) {
      modelA.current.visible = !evoState.showNew;
      modelB.current.visible = evoState.showNew;
    }
    // Skip the material traversal while nothing is tinted (one restore pass runs first).
    const neutral = tintAmt <= 0 && whiten <= 0 && opacity >= 1;
    if (!(neutral && tintWasNeutral.current)) applyTint(a, tintColor, tintAmt, tintI, opacity, whiten);
    tintWasNeutral.current = neutral;
  });

  const showPlate = nameplate && !hidden && !(evo && evoState.active);

  return (
    <group ref={outer}>
      <group ref={action}>
        {evo ? (
          <>
            <group ref={modelA}>
              <SpeciesModel key={evo.from} speciesId={evo.from} animRef={animRef} seed={seed} />
            </group>
            <group ref={modelB} visible={false}>
              <SpeciesModel key={evo.to} speciesId={evo.to} animRef={animRef} seed={seed} />
            </group>
          </>
        ) : (
          <SpeciesModel key={speciesId} speciesId={speciesId} animRef={animRef} seed={seed} />
        )}
      </group>
      {showPlate && (
        <Html position={[0, h + 0.5, 0]} center zIndexRange={[30, 10]} style={{ pointerEvents: 'none' }}>
          {nameplate}
        </Html>
      )}
    </group>
  );
}
