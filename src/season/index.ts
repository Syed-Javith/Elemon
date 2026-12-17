// Seasonal overlay. Everything here is pure data so layouts stay testable; visuals live in the sibling files.
// With the season off every function returns its input untouched, so the normal game is unaffected.
import type { BiomeDef, InteractableDef, NpcLook, RegionLayout, V2 } from '../world/types';
import { SEASON } from './config';

export type Season = 'christmas' | 'newyear';

/** Christmas until 26 December, New Year from the 27th on. `?season=off|christmas|newyear` overrides it for one page load. */
export function resolveSeason(setting: 'christmas' | 'off', search: string, now: Date): Season | null {
  const q = new URLSearchParams(search).get('season');
  if (q === 'off') return null;
  if (q === 'christmas' || q === 'newyear') return q;
  if (setting === 'off') return null;
  const m = now.getMonth(), d = now.getDate();
  return m === 10 || (m === 11 && d < 27) ? 'christmas' : 'newyear';
}

/** The season in effect for this page load (always off in unit tests). */
export const season: Season | null =
  import.meta.env.MODE === 'test' ? null : resolveSeason(SEASON, typeof location !== 'undefined' ? location.search : '', new Date());

/** The year being greeted in the New Year ribbon. */
export function greetingYear(now = new Date()) {
  return now.getMonth() >= 10 ? now.getFullYear() + 1 : now.getFullYear();
}

/** Picks the winter value while a season is on (New Year evenings can have their own). */
export function seasonal<T extends string | number>(normal: T, winter: T, newYear: T = winter): T {
  return season === 'newyear' ? newYear : season ? winter : normal;
}

/** Horizon colour of the New Year evening: sky, fog and background share it. */
export const DUSK = '#8f86b4';

// ---------------------------------------------------------------- placements

export interface GiftDef {
  id: string;
  pos: V2;
  tonics: number;
  box: string;
  ribbon: string;
}

/** Presents hidden around Verdant Meadow. */
export const GIFTS: GiftDef[] = [
  { id: 'tree', pos: [4.6, 15.2], tonics: 1, box: '#c8283a', ribbon: '#ffe9b0' },
  { id: 'cottage', pos: [-7.4, 29.6], tonics: 1, box: '#2f8a4a', ribbon: '#ffffff' },
  { id: 'barn', pos: [-21.6, 18.4], tonics: 1, box: '#3a6ad0', ribbon: '#ffd75a' },
  { id: 'gate', pos: [-5.6, 43], tonics: 1, box: '#8a4ac0', ribbon: '#ffe9b0' },
  { id: 'trailhead', pos: [-6.2, 3.4], tonics: 1, box: '#e8f0fa', ribbon: '#d02a3a' },
  { id: 'hill', pos: [37, 61], tonics: 3, box: '#e0a52a', ribbon: '#c8283a' },
];

export const TREE_POS: V2 = [7.4, 13.4];
export const SNOWMEN: { pos: V2; rot: number; s: number; scarf: string }[] = [
  { pos: [6.2, 19.4], rot: -1.2, s: 1, scarf: '#d02a3a' },
  { pos: [-6.6, 40.4], rot: 1.4, s: 0.85, scarf: '#2f8a4a' },
  { pos: [5.4, -3], rot: -0.5, s: 1.1, scarf: '#3a6ad0' },
];

// ---------------------------------------------------------------- overlays

function winterBiome(b: BiomeDef, s: Season): BiomeDef {
  const eve = s === 'newyear';
  return {
    ...b,
    sky: { ...b.sky, bg: '#b9cfe6', fog: '#d3dfec', fogNear: 45, fogFar: 160, hemiSky: '#dfeaff', hemiGround: '#a9bbd2', hemi: 1.65, turbidity: 6, rayleigh: 1.2 },
    sun: { dir: [0.62, 0.5, 0.42], color: '#ffe0bc', intensity: 3.1 },
    ground: {
      ...b.ground,
      base: '#ccd9ea', dry: '#d8e1ed', dark: '#b8c9de', forest: '#b0c2d8', path: '#9a8c7c', pathEdge: '#b0b7c2',
      shore: '#b4c4d6', mud: '#8b93a0', rock: '#8c939e', peak: '#cfdbea',
    },
    liquid: { ...b.liquid, color: '#3f7fa8', opacity: 0.88 },
    pond: { kind: 'ice', color: '#b4d8ea', level: b.liquid.level, opacity: 0.94 },
    veg: {
      ...b.veg,
      leaf: ['#5d8070', '#6f9478', '#86a082', '#648a7c'],
      pine: ['#2c5f48', '#356d50', '#275549'],
      rock: ['#8a909a', '#9aa0aa', '#7a808c'],
      bush: ['#4a7f5c', '#5a8f68', '#6a9a74'],
      flower: ['#ffffff', '#dcebff', '#d8404a', '#ffffff', '#c8dcf8'],
      grass: ['#c4dad8', '#d0e2e4', '#b4d0c8', '#dae6ee'],
      tall: ['#5f9a78', '#78ac88', '#97c0a4'],
      lilies: false,
    },
    particles: { ...b.particles, kind: 'none' }, // replaced by season/Snowfall
    music: 'winter',
    ...(eve && {
      sky: { ...b.sky, bg: DUSK, fog: DUSK, fogNear: 40, fogFar: 170, hemiSky: '#a9b4f0', hemiGround: '#7f86b4', hemi: 1.25 },
      sun: { dir: [0.62, 0.42, 0.42] as [number, number, number], color: '#ffb98c', intensity: 1.9 },
    }),
  };
}

/** A look with a red and white winter hat. */
export function winterLook(look: NpcLook): NpcLook {
  return { ...look, hat: { color: '#c8242f', kind: 'winter' } };
}
export const seasonalLook = (look: NpcLook): NpcLook => (season ? winterLook(look) : look);

/** A layout dressed for the season. Copies what it changes: the base layout is never modified. */
export function seasonalLayout(L: RegionLayout, s: Season | null = season): RegionLayout {
  if (!s) return L;
  const here = L.region === 'verdant-meadow';
  const solid = (pos: V2, half: number) => ({ pos, half: [half, half] as V2, rot: 0 });
  const gifts: InteractableDef[] = here
    ? GIFTS.map((g) => ({ id: `gift-${g.id}`, area: L.area, pos: g.pos, radius: 2.1, label: 'Open the present', action: `gift:${g.id}` }))
    : [];
  return {
    ...L,
    biome: winterBiome(L.biome, s),
    npcs: L.npcs.map((n) => ({ ...n, look: winterLook(n.look) })),
    interactables: [...L.interactables, ...gifts],
    blockers: [
      ...(L.blockers ?? []),
      ...(here ? [solid(TREE_POS, 1.5), ...SNOWMEN.map((m) => solid(m.pos, 0.6 * m.s)), ...GIFTS.map((g) => solid(g.pos, 0.4))] : []),
    ],
  };
}
