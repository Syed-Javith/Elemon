import type { TypeId } from './types';

export interface BaseStats {
  hp: number;
  atk: number;
  def: number;
  spa: number;
  spd: number;
  spe: number;
}

/** Recipe consumed by the procedural model builder. */
export interface Look {
  kind: 'biped' | 'quad' | 'serpent' | 'bird' | 'ghost' | 'golem';
  scale: number;
  body: string;
  belly: string;
  accent: string;
  eye?: string;
  headSize?: number;
  tail?: 'flame' | 'leaf' | 'fin' | 'thin' | 'feather' | 'bolt' | 'none';
  wings?: 0 | 1 | 2;
  horns?: number;
  ears?: 'pointy' | 'round' | 'fin' | 'none';
  shell?: 0 | 1 | 2;
  plant?: 0 | 1 | 2 | 3;
  spikes?: number;
  mane?: boolean;
  hover?: boolean;
}

export interface CryParams {
  base: number; // Hz
  ratio: number; // FM ratio
  depth: number; // FM depth
  dur: number; // seconds
  sweep: number; // pitch multiplier over the cry
  noise: number; // 0..1 grit
}

export interface Species {
  id: string;
  name: string;
  types: TypeId[];
  base: BaseStats;
  xpYield: number;
  learnset: [number, string][]; // level 0 = learned on evolution
  evolvesTo?: string;
  evoLevel?: number;
  stage: 1 | 2 | 3;
  look: Look;
  cry: CryParams;
  dex: string;
}

const s = (d: Species) => d;

export const SPECIES: Record<string, Species> = Object.fromEntries(
  [
    // ---- Fire line ----
    s({
      id: 'emberkit', name: 'Emberkit', types: ['fire'], stage: 1,
      base: { hp: 40, atk: 54, def: 42, spa: 60, spd: 48, spe: 66 }, xpYield: 64,
      learnset: [[1, 'tackle'], [1, 'snarl'], [6, 'ember'], [9, 'quick-strike'], [13, 'flame-fang']],
      evolvesTo: 'blazefang', evoLevel: 16,
      look: { kind: 'biped', scale: 0.75, body: '#ff8a3d', belly: '#ffe0a3', accent: '#ffcc33', headSize: 1.15, tail: 'flame', ears: 'pointy' },
      cry: { base: 620, ratio: 2, depth: 180, dur: 0.35, sweep: 1.4, noise: 0.1 },
      dex: 'A spry kit whose tail-flame flares brighter when it is happy.',
    }),
    s({
      id: 'blazefang', name: 'Blazefang', types: ['fire'], stage: 2,
      base: { hp: 58, atk: 66, def: 58, spa: 80, spd: 64, spe: 82 }, xpYield: 142,
      learnset: [[0, 'rend'], [20, 'power-up'], [25, 'blaze-burst'], [31, 'crushing-blow']],
      evolvesTo: 'infernox', evoLevel: 36,
      look: { kind: 'biped', scale: 1.05, body: '#e8582a', belly: '#ffd08a', accent: '#ffb020', headSize: 1.0, tail: 'flame', ears: 'pointy', horns: 1, spikes: 3 },
      cry: { base: 420, ratio: 1.5, depth: 260, dur: 0.5, sweep: 0.8, noise: 0.25 },
      dex: 'Its fangs glow red-hot. It challenges anything that looks strong.',
    }),
    s({
      id: 'infernox', name: 'Infernox', types: ['fire', 'dragon'], stage: 3,
      base: { hp: 78, atk: 88, def: 76, spa: 110, spd: 84, spe: 100 }, xpYield: 236,
      learnset: [[0, 'dragon-claw'], [40, 'inferno-wave'], [44, 'wyrm-tempest']],
      look: { kind: 'biped', scale: 1.45, body: '#c9341f', belly: '#ffc070', accent: '#ffd23d', headSize: 0.95, tail: 'flame', ears: 'none', horns: 2, wings: 2, spikes: 5 },
      cry: { base: 220, ratio: 1.25, depth: 320, dur: 0.85, sweep: 0.6, noise: 0.4 },
      dex: 'Wreathed in dragonfire, it soars above volcano rims at dusk.',
    }),
    // ---- Water line ----
    s({
      id: 'drizzlet', name: 'Drizzlet', types: ['water'], stage: 1,
      base: { hp: 44, atk: 48, def: 64, spa: 50, spd: 62, spe: 42 }, xpYield: 64,
      learnset: [[1, 'tackle'], [1, 'stare-down'], [6, 'water-jet'], [10, 'quick-strike'], [14, 'bubble-lash']],
      evolvesTo: 'rivershell', evoLevel: 16,
      look: { kind: 'quad', scale: 0.75, body: '#4aa8ff', belly: '#d8f0ff', accent: '#2b6fd6', headSize: 1.15, tail: 'fin', ears: 'fin', shell: 1 },
      cry: { base: 700, ratio: 3, depth: 120, dur: 0.3, sweep: 1.2, noise: 0.05 },
      dex: 'It bobs along riverbanks, squirting water at anything curious.',
    }),
    s({
      id: 'rivershell', name: 'Rivershell', types: ['water'], stage: 2,
      base: { hp: 59, atk: 63, def: 80, spa: 65, spd: 80, spe: 58 }, xpYield: 142,
      learnset: [[0, 'tide-crash'], [22, 'power-up'], [28, 'torrent-cannon']],
      evolvesTo: 'tsunamaw', evoLevel: 36,
      look: { kind: 'quad', scale: 1.05, body: '#2f86e8', belly: '#cfeaff', accent: '#1d4fa8', headSize: 1.0, tail: 'fin', ears: 'fin', shell: 1, spikes: 2 },
      cry: { base: 480, ratio: 2, depth: 200, dur: 0.5, sweep: 0.9, noise: 0.12 },
      dex: 'Its hardened shell channels river currents into crushing charges.',
    }),
    s({
      id: 'tsunamaw', name: 'Tsunamaw', types: ['water', 'rock'], stage: 3,
      base: { hp: 79, atk: 85, def: 105, spa: 85, spd: 100, spe: 76 }, xpYield: 236,
      learnset: [[0, 'boulder-crash'], [40, 'rockslide'], [44, 'palm-strike']],
      look: { kind: 'quad', scale: 1.45, body: '#1f62c4', belly: '#bfe2ff', accent: '#8a7550', headSize: 0.95, tail: 'fin', ears: 'fin', shell: 2, horns: 1 },
      cry: { base: 190, ratio: 1.5, depth: 260, dur: 0.9, sweep: 0.7, noise: 0.3 },
      dex: 'Reef-stone grows from its shell. Its roar is said to summon tides.',
    }),
    // ---- Grass line ----
    s({
      id: 'sproutling', name: 'Sproutling', types: ['grass'], stage: 1,
      base: { hp: 46, atk: 50, def: 52, spa: 60, spd: 58, spe: 44 }, xpYield: 64,
      learnset: [[1, 'tackle'], [1, 'snarl'], [6, 'vine-lash'], [9, 'spore-cloud'], [13, 'leaf-shards']],
      evolvesTo: 'thornback', evoLevel: 16,
      look: { kind: 'quad', scale: 0.75, body: '#6fd18a', belly: '#e4ffd8', accent: '#2f9a4a', headSize: 1.2, tail: 'leaf', ears: 'round', plant: 1 },
      cry: { base: 560, ratio: 2.5, depth: 140, dur: 0.35, sweep: 1.3, noise: 0.05 },
      dex: 'The seedling on its back drinks sunlight while it naps.',
    }),
    s({
      id: 'thornback', name: 'Thornback', types: ['grass'], stage: 2,
      base: { hp: 62, atk: 64, def: 66, spa: 78, spd: 76, spe: 60 }, xpYield: 142,
      learnset: [[0, 'thorn-spear'], [20, 'venom-sting'], [25, 'petal-gale'], [29, 'power-up']],
      evolvesTo: 'verdantusk', evoLevel: 32,
      look: { kind: 'quad', scale: 1.05, body: '#3fb36a', belly: '#d2f7c4', accent: '#e65d8f', headSize: 1.0, tail: 'leaf', ears: 'round', plant: 2, spikes: 4 },
      cry: { base: 400, ratio: 2, depth: 220, dur: 0.55, sweep: 0.85, noise: 0.15 },
      dex: 'A ridge of thorns guards the bud that blooms on its back.',
    }),
    s({
      id: 'verdantusk', name: 'Verdantusk', types: ['grass', 'poison'], stage: 3,
      base: { hp: 82, atk: 86, def: 84, spa: 100, spd: 98, spe: 80 }, xpYield: 236,
      learnset: [[0, 'toxic-sludge'], [38, 'crushing-blow'], [44, 'rising-knee']],
      look: { kind: 'quad', scale: 1.45, body: '#2a8f55', belly: '#c4ecb0', accent: '#c13d86', headSize: 0.95, tail: 'leaf', ears: 'round', plant: 3, horns: 2, spikes: 5 },
      cry: { base: 200, ratio: 1.75, depth: 300, dur: 0.85, sweep: 0.65, noise: 0.25 },
      dex: 'Its great bloom exhales a heady, toxic perfume.',
    }),
    // ---- Opponents ----
    s({
      id: 'gnawrat', name: 'Gnawrat', types: ['normal'], stage: 1,
      base: { hp: 35, atk: 52, def: 34, spa: 25, spd: 34, spe: 70 }, xpYield: 50,
      learnset: [[1, 'tackle'], [1, 'snarl'], [5, 'quick-strike'], [10, 'palm-strike'], [14, 'rend'], [22, 'crushing-blow']],
      look: { kind: 'quad', scale: 0.6, body: '#9c7bb8', belly: '#efe2f7', accent: '#6b4f85', headSize: 1.1, tail: 'thin', ears: 'round' },
      cry: { base: 900, ratio: 4, depth: 90, dur: 0.22, sweep: 1.5, noise: 0.2 },
      dex: 'Gnaws through anything. Lives in the tall grass around the arena.',
    }),
    s({
      id: 'featherpip', name: 'Featherpip', types: ['normal', 'flying'], stage: 1,
      base: { hp: 40, atk: 44, def: 38, spa: 34, spd: 36, spe: 58 }, xpYield: 50,
      learnset: [[1, 'tackle'], [1, 'gust'], [6, 'quick-strike'], [12, 'wing-strike'], [22, 'sky-dive']],
      look: { kind: 'bird', scale: 0.6, body: '#c99a62', belly: '#fff1d6', accent: '#e8c33a', headSize: 1.0, tail: 'feather', wings: 1, hover: true },
      cry: { base: 1100, ratio: 3, depth: 160, dur: 0.25, sweep: 1.6, noise: 0.05 },
      dex: 'A chirpy little bird that flits between arena flagpoles.',
    }),
    s({
      id: 'sparkit', name: 'Sparkit', types: ['electric'], stage: 1,
      base: { hp: 38, atk: 50, def: 36, spa: 58, spd: 44, spe: 92 }, xpYield: 100,
      learnset: [[1, 'tackle'], [1, 'static-wave'], [6, 'spark'], [9, 'quick-strike'], [18, 'volt-bolt']],
      look: { kind: 'quad', scale: 0.65, body: '#ffd84a', belly: '#fff6c8', accent: '#3a3a52', headSize: 1.15, tail: 'bolt', ears: 'pointy' },
      cry: { base: 980, ratio: 5, depth: 260, dur: 0.28, sweep: 1.1, noise: 0.3 },
      dex: 'Its fur crackles with static. Touching it is a shocking idea.',
    }),
    s({
      id: 'pebblor', name: 'Pebblor', types: ['rock'], stage: 1,
      base: { hp: 48, atk: 78, def: 96, spa: 30, spd: 36, spe: 22 }, xpYield: 95,
      learnset: [[1, 'tackle'], [1, 'stare-down'], [5, 'pebble-toss'], [15, 'rockslide'], [24, 'palm-strike'], [28, 'boulder-crash']],
      look: { kind: 'golem', scale: 0.85, body: '#8f8476', belly: '#b6aa96', accent: '#5e554a', headSize: 1.0, tail: 'none' },
      cry: { base: 160, ratio: 1.1, depth: 80, dur: 0.45, sweep: 0.9, noise: 0.6 },
      dex: 'It rolls down hillsides and naps where it stops.',
    }),
    s({
      id: 'wispook', name: 'Wispook', types: ['ghost', 'poison'], stage: 1,
      base: { hp: 46, atk: 50, def: 46, spa: 92, spd: 56, spe: 82 }, xpYield: 130,
      learnset: [[1, 'venom-sting'], [1, 'haunting-wail'], [10, 'hex-orb'], [24, 'toxic-sludge']],
      look: { kind: 'ghost', scale: 0.9, body: '#7a5cc9', belly: '#b9a3ff', accent: '#3b2a6b', eye: '#ffe14d', headSize: 1.0, tail: 'none', hover: true },
      cry: { base: 330, ratio: 0.5, depth: 300, dur: 0.7, sweep: 0.5, noise: 0.15 },
      dex: 'A drifting wisp of toxic mist that giggles in the dark.',
    }),
    s({
      id: 'cindhound', name: 'Cindhound', types: ['fire'], stage: 2,
      base: { hp: 62, atk: 82, def: 50, spa: 70, spd: 52, spe: 72 }, xpYield: 140,
      learnset: [[1, 'snarl'], [1, 'ember'], [10, 'flame-fang'], [16, 'rend'], [26, 'blaze-burst'], [30, 'crushing-blow']],
      look: { kind: 'quad', scale: 1.0, body: '#3b2b2b', belly: '#ff9b4a', accent: '#ff5a1f', headSize: 0.95, tail: 'flame', ears: 'pointy', mane: true },
      cry: { base: 300, ratio: 1.5, depth: 240, dur: 0.5, sweep: 0.8, noise: 0.35 },
      dex: 'A loyal hound with an ember mane. It guards the arena at night.',
    }),
    s({
      id: 'serpentide', name: 'Serpentide', types: ['water', 'dragon'], stage: 3,
      base: { hp: 82, atk: 98, def: 72, spa: 70, spd: 92, spe: 80 }, xpYield: 190,
      learnset: [[1, 'water-jet'], [1, 'snarl'], [10, 'bubble-lash'], [24, 'dragon-pulse'], [28, 'tide-crash'], [32, 'torrent-cannon']],
      look: { kind: 'serpent', scale: 1.35, body: '#2a5fa8', belly: '#ffe7a8', accent: '#d64545', headSize: 1.0, tail: 'fin', ears: 'fin', horns: 2 },
      cry: { base: 180, ratio: 2, depth: 340, dur: 0.95, sweep: 0.6, noise: 0.35 },
      dex: 'A sea serpent that coils around storm clouds over the bay.',
    }),
    s({
      id: 'wyrmlord', name: 'Wyrmlord', types: ['dragon', 'flying'], stage: 3,
      base: { hp: 90, atk: 124, def: 92, spa: 100, spd: 98, spe: 82 }, xpYield: 260,
      learnset: [[1, 'dragon-claw'], [1, 'wing-strike'], [1, 'power-up'], [30, 'sky-dive'], [34, 'crushing-blow'], [38, 'wyrm-tempest']],
      look: { kind: 'biped', scale: 1.6, body: '#5b46c9', belly: '#e6d6ff', accent: '#ffd23d', headSize: 0.9, tail: 'thin', ears: 'none', horns: 2, wings: 2, spikes: 6 },
      cry: { base: 140, ratio: 1.33, depth: 380, dur: 1.1, sweep: 0.55, noise: 0.45 },
      dex: 'The Champion\'s partner. Its wingbeats can level forests.',
    }),
  ].map((sp) => [sp.id, sp]),
);

export const STARTERS = ['emberkit', 'drizzlet', 'sproutling'] as const;

export function getSpecies(id: string): Species {
  const sp = SPECIES[id];
  if (!sp) throw new Error(`Unknown species ${id}`);
  return sp;
}

/** Estimated standing height of the procedural model, in world units. */
export function baseSpeciesHeight(id: string): number {
  const l = getSpecies(id).look;
  const k = l.kind === 'serpent' ? 1.6 : l.kind === 'bird' ? 1.1 : l.kind === 'ghost' ? 1.3 : l.kind === 'quad' ? 1.15 : 1.5;
  return l.scale * k + (l.hover ? 0.4 : 0);
}

// Height overrides are pushed in by the model registry (registry -> species, never the reverse),
// so this module stays free of scene imports and there is no import cycle.
const heightOverrides = new Map<string, number>();

/** Set (or clear with null) a model-specific height for a species. */
export function setSpeciesHeightOverride(id: string, height: number | null) {
  if (height === null) heightOverrides.delete(id);
  else heightOverrides.set(id, height);
}

/** Standing height used by the camera, nameplates and VFX: model override if configured, else the estimate. */
export function speciesHeight(id: string): number {
  return heightOverrides.get(id) ?? baseSpeciesHeight(id);
}
