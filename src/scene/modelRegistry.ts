// Model registry: loads public/models/manifest.json once, validates it, and exposes per-species
// GLB configuration. Pure logic (parsing, clip resolution, transforms) is exported for tests.
import { useSyncExternalStore } from 'react';
import { AnimationClip, PropertyBinding, type Object3D } from 'three';
import { SPECIES, setSpeciesHeightOverride } from '../data/species';

// ---------------------------------------------------------------- types

export const CLIP_KEYS = ['idle', 'attack', 'special', 'hit', 'faint', 'enter'] as const;
export type ClipKey = (typeof CLIP_KEYS)[number];
export type Vec3 = [number, number, number];

export interface ModelConfig {
  speciesId: string;
  file: string;
  url: string;
  /** Extra rotation around Y in radians, e.g. Math.PI for models that face -Z. */
  rotationY: number;
  /** Standing height in world units; overrides the procedural estimate everywhere. */
  height?: number;
  /** World-space offset applied after scaling. */
  offset: Vec3;
  /** Explicit clip names; anything missing falls back to name matching. */
  clips: Partial<Record<ClipKey, string>>;
  /** True when attack clips move the creature themselves (procedural lunge is suppressed). */
  rootMotion: boolean;
}

export interface ParsedManifest {
  models: Record<string, ModelConfig>;
  warnings: string[];
}

export type RegistryStatus = 'idle' | 'loading' | 'ready';

export interface RegistryState {
  status: RegistryStatus;
  models: Record<string, ModelConfig>;
  warnings: string[];
}

// ---------------------------------------------------------------- paths

const BASE: string = (import.meta.env?.BASE_URL as string | undefined) ?? '/';
export const MODELS_BASE = `${BASE}models/`;
export const MANIFEST_URL = `${MODELS_BASE}manifest.json`;
export const DRACO_PATH = `${BASE}draco/`;

/** Files are relative to public/models unless they are root-relative or absolute URLs. */
export function resolveModelUrl(file: string): string {
  if (/^[a-z][a-z0-9+.-]*:/i.test(file) || file.startsWith('/')) return file;
  return MODELS_BASE + file.replace(/^\.\//, '');
}

// ---------------------------------------------------------------- parsing & validation

const KNOWN_FIELDS = new Set(['file', 'rotationY', 'height', 'offset', 'clips', 'rootMotion']);
const MAX_HEIGHT = 50;

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const validFile = (f: string) => f.length > 0 && /\.(glb|gltf)(\?.*)?$/i.test(f);

function baseConfig(speciesId: string, file: string): ModelConfig {
  return { speciesId, file, url: resolveModelUrl(file), rotationY: 0, offset: [0, 0, 0], clips: {}, rootMotion: false };
}

function parseEntry(id: string, entry: unknown, warn: (m: string) => void): ModelConfig | null {
  // Legacy format: "emberkit": "emberkit.glb"
  if (typeof entry === 'string') {
    const file = entry.trim();
    if (!validFile(file)) {
      warn(`"${id}": "${entry}" is not a .glb/.gltf file. Using the procedural model.`);
      return null;
    }
    return baseConfig(id, file);
  }
  if (!isObj(entry)) {
    warn(`"${id}": entry must be a file name or an object. Using the procedural model.`);
    return null;
  }
  const file = typeof entry.file === 'string' ? entry.file.trim() : '';
  if (!validFile(file)) {
    warn(`"${id}": missing or invalid "file" (must end in .glb or .gltf). Using the procedural model.`);
    return null;
  }
  const cfg = baseConfig(id, file);

  if (entry.rotationY !== undefined) {
    if (isNum(entry.rotationY)) cfg.rotationY = entry.rotationY;
    else warn(`"${id}": "rotationY" must be a number (radians). Ignored.`);
  }
  if (entry.height !== undefined) {
    if (isNum(entry.height) && entry.height > 0 && entry.height <= MAX_HEIGHT) cfg.height = entry.height;
    else warn(`"${id}": "height" must be a number between 0 and ${MAX_HEIGHT}. Ignored.`);
  }
  if (entry.offset !== undefined) {
    const o = entry.offset;
    if (Array.isArray(o) && o.length === 3 && o.every(isNum)) cfg.offset = [o[0], o[1], o[2]];
    else warn(`"${id}": "offset" must be [x, y, z] numbers. Ignored.`);
  }
  if (entry.clips !== undefined) {
    if (isObj(entry.clips)) {
      for (const [k, v] of Object.entries(entry.clips)) {
        if (!(CLIP_KEYS as readonly string[]).includes(k)) {
          warn(`"${id}": unknown clip key "${k}" (expected ${CLIP_KEYS.join(', ')}). Ignored.`);
        } else if (typeof v === 'string' && v.trim()) {
          cfg.clips[k as ClipKey] = v.trim();
        } else {
          warn(`"${id}": clip "${k}" must be a non-empty string. Ignored.`);
        }
      }
    } else {
      warn(`"${id}": "clips" must be an object. Ignored.`);
    }
  }
  if (entry.rootMotion !== undefined) {
    if (typeof entry.rootMotion === 'boolean') cfg.rootMotion = entry.rootMotion;
    else warn(`"${id}": "rootMotion" must be true or false. Ignored.`);
  }
  for (const k of Object.keys(entry)) {
    if (!KNOWN_FIELDS.has(k) && !k.startsWith('_')) warn(`"${id}": unknown field "${k}". Ignored.`);
  }
  return cfg;
}

/** Validate a manifest object. Never throws; bad entries are skipped with a warning. */
export function parseManifest(raw: unknown): ParsedManifest {
  const warnings: string[] = [];
  const models: Record<string, ModelConfig> = {};
  const warn = (m: string) => warnings.push(m);
  if (!isObj(raw)) {
    warn('Manifest must be a JSON object. No models loaded.');
    return { models, warnings };
  }
  if (raw.models === undefined) return { models, warnings };
  if (!isObj(raw.models)) {
    warn('"models" must be an object. No models loaded.');
    return { models, warnings };
  }
  for (const [id, entry] of Object.entries(raw.models)) {
    if (id.startsWith('_')) continue; // comment keys
    if (!SPECIES[id]) {
      warn(`Unknown species "${id}". Ignored.`);
      continue;
    }
    const cfg = parseEntry(id, entry, warn);
    if (cfg) models[id] = cfg;
  }
  return { models, warnings };
}

// ---------------------------------------------------------------- clip resolution

const PATTERNS: Record<ClipKey, RegExp> = {
  idle: /idle|stand|breath/i,
  attack: /attack|atk|strike|bite|punch|slash|tackle|claw|melee/i,
  special: /special|cast|spell|skill|magic|ability/i,
  hit: /hit|hurt|damage|flinch|impact/i,
  faint: /faint|die|death|dead|knock.?out|\bko\b/i,
  enter: /enter|spawn|appear|intro|summon/i,
};

// A name that matches a more specific key never counts for the broader one:
// "SpecialAttack" is special, not attack; "AttackIdle" is attack, not idle.
const EXCLUDE: Partial<Record<ClipKey, ClipKey[]>> = {
  attack: ['special'],
  idle: ['attack', 'special', 'hit', 'faint', 'enter'],
  hit: ['faint'],
};

function findExact(names: readonly string[], wanted: string): string | null {
  return names.find((n) => n === wanted) ?? names.find((n) => n.toLowerCase() === wanted.toLowerCase()) ?? null;
}

/**
 * Pick the clip for `key`: an explicit name first (exact, then case-insensitive),
 * otherwise name matching, skipping clips explicitly assigned to other keys.
 */
export function resolveClip(names: readonly string[], key: ClipKey, explicit?: string, taken: ReadonlySet<string> = new Set()): string | null {
  if (explicit) {
    const hit = findExact(names, explicit);
    if (hit) return hit;
  }
  const excluded = EXCLUDE[key] ?? [];
  const candidates = names.filter((n) => !taken.has(n) && PATTERNS[key].test(n) && !excluded.some((k) => PATTERNS[k].test(n)));
  return candidates.find((n) => n.toLowerCase() === key) ?? candidates[0] ?? null;
}

/** Resolve every clip key at once. Explicit names that don't exist fall back to matching. */
export function resolveClips(names: readonly string[], explicit: Partial<Record<ClipKey, string>> = {}): Record<ClipKey, string | null> {
  const taken = new Set<string>();
  for (const k of CLIP_KEYS) {
    const e = explicit[k];
    const hit = e ? findExact(names, e) : null;
    if (hit) taken.add(hit);
  }
  const out = {} as Record<ClipKey, string | null>;
  for (const k of CLIP_KEYS) {
    const own = explicit[k] ? findExact(names, explicit[k]!) : null;
    const others = new Set([...taken].filter((n) => n !== own));
    out[k] = resolveClip(names, k, explicit[k], others);
  }
  return out;
}

/**
 * Which clip a battle animation should play, with substitutes: attack and special stand in for
 * each other when only one exists. Anything else (buff, dodge) stays procedural.
 */
export function clipForAnim(name: string, has: (k: ClipKey) => boolean): ClipKey | null {
  const pick = (...keys: ClipKey[]) => keys.find(has) ?? null;
  switch (name) {
    case 'attack':
      return pick('attack', 'special');
    case 'special':
      return pick('special', 'attack');
    case 'enter':
    case 'hit':
    case 'faint':
    case 'idle':
      return pick(name);
    default:
      return null;
  }
}

// ---------------------------------------------------------------- transforms

export interface ModelTransform {
  /** Uniform scale for the cloned scene. */
  scale: number;
  /** Position for the cloned scene: centres X/Z and puts the feet on y = 0. */
  position: Vec3;
  /** Rotation and offset for the wrapper group around the centred model. */
  rotationY: number;
  offset: Vec3;
}

/** Scale a model's bounding box to `targetHeight`, centre it and ground it. */
export function computeModelTransform(
  box: { min: Vec3; max: Vec3 },
  targetHeight: number,
  cfg: Pick<ModelConfig, 'rotationY' | 'offset'>,
): ModelTransform {
  const sizeY = box.max[1] - box.min[1];
  const scale = sizeY > 1e-6 && targetHeight > 0 ? targetHeight / sizeY : 1;
  const cx = (box.min[0] + box.max[0]) / 2;
  const cz = (box.min[2] + box.max[2]) / 2;
  return {
    scale,
    position: [-cx * scale, -box.min[1] * scale, -cz * scale],
    rotationY: cfg.rotationY,
    offset: [...cfg.offset] as Vec3,
  };
}

/** Name of the top-most bone (the usual root-motion carrier), or null for unskinned models. */
export function findRootBoneName(root: Object3D): string | null {
  let name: string | null = null;
  root.traverse((o) => {
    if (name === null && (o as { isBone?: boolean }).isBone && !(o.parent as { isBone?: boolean } | null)?.isBone) name = o.name;
  });
  return name;
}

/**
 * Return a copy of `clip` whose root-bone position keeps its first-frame X/Z, so the creature
 * stays on its platform while vertical bob is preserved. The original (cached) clip is untouched.
 */
export function lockRootMotion(clip: AnimationClip, rootNodeName: string | null): AnimationClip {
  if (!rootNodeName) return clip;
  const out = clip.clone();
  for (const track of out.tracks) {
    const parsed = PropertyBinding.parseTrackName(track.name);
    if (parsed.nodeName !== rootNodeName || parsed.propertyName !== 'position') continue;
    const v = track.values;
    if (v.length !== track.times.length * 3) continue; // cubic-spline tracks carry tangents; leave them
    const x0 = v[0];
    const z0 = v[2];
    for (let i = 0; i < v.length; i += 3) {
      v[i] = x0;
      v[i + 2] = z0;
    }
  }
  return out;
}

// ---------------------------------------------------------------- runtime registry

let state: RegistryState = { status: 'idle', models: {}, warnings: [] };
const listeners = new Set<() => void>();
let loadPromise: Promise<RegistryState> | null = null;
let preloader: ((url: string) => void) | null = null;
const preloaded = new Set<string>();

function setState(next: RegistryState) {
  state = next;
  listeners.forEach((l) => l());
}

function runPreload() {
  if (!preloader || state.status !== 'ready') return;
  for (const cfg of Object.values(state.models)) {
    if (preloaded.has(cfg.url)) continue;
    preloaded.add(cfg.url);
    try {
      preloader(cfg.url);
    } catch (err) {
      console.warn(`[models] preload failed for ${cfg.url}`, err);
    }
  }
}

/** Apply a parsed manifest: publish configs and register height overrides. */
export function applyManifest(parsed: ParsedManifest) {
  for (const id of Object.keys(state.models)) setSpeciesHeightOverride(id, null);
  for (const cfg of Object.values(parsed.models)) if (cfg.height) setSpeciesHeightOverride(cfg.speciesId, cfg.height);
  for (const w of parsed.warnings) console.warn('[models]', w);
  setState({ status: 'ready', models: parsed.models, warnings: parsed.warnings });
  runPreload();
}

type Fetcher = (url: string) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;

/** Load the manifest once. Concurrent and repeated calls share the same request. */
export function loadModelRegistry(fetcher?: Fetcher): Promise<RegistryState> {
  if (loadPromise) return loadPromise;
  const f: Fetcher | undefined = fetcher ?? (typeof fetch === 'function' ? (url) => fetch(url) : undefined);
  setState({ ...state, status: 'loading' });
  loadPromise = (async () => {
    let parsed: ParsedManifest;
    try {
      if (!f) throw new Error('fetch is unavailable');
      const res = await f(MANIFEST_URL);
      if (!res.ok) {
        parsed = { models: {}, warnings: res.status === 404 ? [] : [`Manifest request failed (HTTP ${res.status}). Using procedural models.`] };
      } else {
        parsed = parseManifest(await res.json());
      }
    } catch (err) {
      parsed = { models: {}, warnings: [`Could not load the model manifest (${String(err)}). Using procedural models.`] };
    }
    applyManifest(parsed);
    return state;
  })();
  return loadPromise;
}

/** Register the GLB preloader (set by CreatureModel so this module stays free of drei). */
export function setModelPreloader(fn: (url: string) => void) {
  preloader = fn;
  runPreload();
}

export function getModelConfig(speciesId: string): ModelConfig | null {
  return state.models[speciesId] ?? null;
}

export function getModelRegistryState(): RegistryState {
  return state;
}

/** Drop a species' GLB after a load failure so everything falls back to the procedural model. */
export function markModelFailed(speciesId: string) {
  if (!state.models[speciesId]) return;
  const { [speciesId]: _gone, ...rest } = state.models;
  setSpeciesHeightOverride(speciesId, null);
  setState({ ...state, models: rest });
}

export function subscribeModelRegistry(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** React hook: the species' model config, or null (not configured, still loading, or failed). */
export function useModelConfig(speciesId: string): ModelConfig | null {
  return useSyncExternalStore(
    subscribeModelRegistry,
    () => state.models[speciesId] ?? null,
    () => null,
  );
}

/** Test helper: forget everything loaded so far. */
export function resetModelRegistry() {
  for (const id of Object.keys(state.models)) setSpeciesHeightOverride(id, null);
  loadPromise = null;
  preloader = null;
  preloaded.clear();
  setState({ status: 'idle', models: {}, warnings: [] });
}
