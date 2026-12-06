import type { TypeId } from './types';

export type Category = 'physical' | 'special' | 'status';
export type StatKey = 'atk' | 'def' | 'spa' | 'spd' | 'spe';
export type StatusId = 'burn' | 'poison' | 'paralyze';

export type MoveEffect =
  | { kind: 'status'; status: StatusId; chance: number }
  | { kind: 'stat'; target: 'self' | 'foe'; stat: StatKey; stages: number; chance: number };

export interface MoveDef {
  id: string;
  name: string;
  type: TypeId;
  category: Category;
  power: number;
  accuracy: number; // 0-100
  pp: number;
  priority: number;
  highCrit?: boolean;
  effect?: MoveEffect;
  desc: string;
}

const m = (d: MoveDef) => d;

export const MOVES: Record<string, MoveDef> = Object.fromEntries(
  [
    // Normal
    m({ id: 'tackle', name: 'Tackle', type: 'normal', category: 'physical', power: 40, accuracy: 100, pp: 35, priority: 0, desc: 'A full-body charge.' }),
    m({ id: 'quick-strike', name: 'Quick Strike', type: 'normal', category: 'physical', power: 40, accuracy: 100, pp: 30, priority: 1, desc: 'Always strikes first.' }),
    m({ id: 'rend', name: 'Rend', type: 'normal', category: 'physical', power: 70, accuracy: 100, pp: 20, priority: 0, highCrit: true, desc: 'Raking claws. High critical-hit ratio.' }),
    m({ id: 'crushing-blow', name: 'Crushing Blow', type: 'normal', category: 'physical', power: 85, accuracy: 100, pp: 15, priority: 0, effect: { kind: 'status', status: 'paralyze', chance: 30 }, desc: 'May paralyze the target.' }),
    m({ id: 'snarl', name: 'Snarl', type: 'normal', category: 'status', power: 0, accuracy: 100, pp: 40, priority: 0, effect: { kind: 'stat', target: 'foe', stat: 'atk', stages: -1, chance: 100 }, desc: "Lowers the foe's Attack." }),
    m({ id: 'stare-down', name: 'Stare Down', type: 'normal', category: 'status', power: 0, accuracy: 100, pp: 30, priority: 0, effect: { kind: 'stat', target: 'foe', stat: 'def', stages: -1, chance: 100 }, desc: "Lowers the foe's Defense." }),
    m({ id: 'power-up', name: 'Power Up', type: 'normal', category: 'status', power: 0, accuracy: 100, pp: 20, priority: 0, effect: { kind: 'stat', target: 'self', stat: 'atk', stages: 2, chance: 100 }, desc: 'Sharply raises Attack.' }),
    // Fire
    m({ id: 'ember', name: 'Ember', type: 'fire', category: 'special', power: 40, accuracy: 100, pp: 25, priority: 0, effect: { kind: 'status', status: 'burn', chance: 10 }, desc: 'Small flames. May burn.' }),
    m({ id: 'flame-fang', name: 'Flame Fang', type: 'fire', category: 'physical', power: 65, accuracy: 95, pp: 15, priority: 0, effect: { kind: 'status', status: 'burn', chance: 10 }, desc: 'Burning bite. May burn.' }),
    m({ id: 'blaze-burst', name: 'Blaze Burst', type: 'fire', category: 'special', power: 90, accuracy: 100, pp: 15, priority: 0, effect: { kind: 'status', status: 'burn', chance: 10 }, desc: 'A stream of fire. May burn.' }),
    m({ id: 'inferno-wave', name: 'Inferno Wave', type: 'fire', category: 'special', power: 110, accuracy: 85, pp: 5, priority: 0, effect: { kind: 'status', status: 'burn', chance: 30 }, desc: 'A roaring wall of flame.' }),
    // Water
    m({ id: 'water-jet', name: 'Water Jet', type: 'water', category: 'special', power: 40, accuracy: 100, pp: 25, priority: 0, desc: 'A pressurized squirt.' }),
    m({ id: 'bubble-lash', name: 'Bubble Lash', type: 'water', category: 'special', power: 65, accuracy: 100, pp: 20, priority: 0, effect: { kind: 'stat', target: 'foe', stat: 'spe', stages: -1, chance: 10 }, desc: 'May lower Speed.' }),
    m({ id: 'tide-crash', name: 'Tide Crash', type: 'water', category: 'physical', power: 85, accuracy: 100, pp: 15, priority: 0, desc: 'Slams like a breaking wave.' }),
    m({ id: 'torrent-cannon', name: 'Torrent Cannon', type: 'water', category: 'special', power: 110, accuracy: 85, pp: 5, priority: 0, desc: 'A crushing blast of water.' }),
    // Grass
    m({ id: 'vine-lash', name: 'Vine Lash', type: 'grass', category: 'physical', power: 45, accuracy: 100, pp: 25, priority: 0, desc: 'Whips with vines.' }),
    m({ id: 'leaf-shards', name: 'Leaf Shards', type: 'grass', category: 'physical', power: 60, accuracy: 95, pp: 25, priority: 0, highCrit: true, desc: 'Razor leaves. High crit ratio.' }),
    m({ id: 'thorn-spear', name: 'Thorn Spear', type: 'grass', category: 'physical', power: 90, accuracy: 100, pp: 10, priority: 0, desc: 'Impales with a giant thorn.' }),
    m({ id: 'petal-gale', name: 'Petal Gale', type: 'grass', category: 'special', power: 95, accuracy: 100, pp: 10, priority: 0, desc: 'A storm of sharp petals.' }),
    m({ id: 'spore-cloud', name: 'Spore Cloud', type: 'grass', category: 'status', power: 0, accuracy: 80, pp: 20, priority: 0, effect: { kind: 'status', status: 'poison', chance: 100 }, desc: 'Poisons the target.' }),
    // Electric
    m({ id: 'spark', name: 'Spark', type: 'electric', category: 'physical', power: 55, accuracy: 100, pp: 20, priority: 0, effect: { kind: 'status', status: 'paralyze', chance: 30 }, desc: 'May paralyze.' }),
    m({ id: 'volt-bolt', name: 'Volt Bolt', type: 'electric', category: 'special', power: 90, accuracy: 100, pp: 15, priority: 0, effect: { kind: 'status', status: 'paralyze', chance: 10 }, desc: 'A strong jolt. May paralyze.' }),
    m({ id: 'static-wave', name: 'Static Wave', type: 'electric', category: 'status', power: 0, accuracy: 90, pp: 20, priority: 0, effect: { kind: 'status', status: 'paralyze', chance: 100 }, desc: 'Paralyzes the target.' }),
    // Rock
    m({ id: 'pebble-toss', name: 'Pebble Toss', type: 'rock', category: 'physical', power: 50, accuracy: 95, pp: 20, priority: 0, desc: 'Hurls stones.' }),
    m({ id: 'rockslide', name: 'Rockslide', type: 'rock', category: 'physical', power: 75, accuracy: 90, pp: 10, priority: 0, desc: 'Drops boulders on the foe.' }),
    m({ id: 'boulder-crash', name: 'Boulder Crash', type: 'rock', category: 'physical', power: 100, accuracy: 85, pp: 5, priority: 0, desc: 'A massive rock impact.' }),
    // Flying
    m({ id: 'gust', name: 'Gust', type: 'flying', category: 'special', power: 40, accuracy: 100, pp: 35, priority: 0, desc: 'Whips up wind.' }),
    m({ id: 'wing-strike', name: 'Wing Strike', type: 'flying', category: 'physical', power: 60, accuracy: 100, pp: 35, priority: 0, desc: 'Strikes with wings.' }),
    m({ id: 'sky-dive', name: 'Sky Dive', type: 'flying', category: 'physical', power: 90, accuracy: 95, pp: 15, priority: 0, desc: 'Dives from high above.' }),
    // Ghost
    m({ id: 'hex-orb', name: 'Hex Orb', type: 'ghost', category: 'special', power: 75, accuracy: 100, pp: 15, priority: 0, desc: 'A cursed orb of shadow.' }),
    m({ id: 'haunting-wail', name: 'Haunting Wail', type: 'ghost', category: 'status', power: 0, accuracy: 100, pp: 20, priority: 0, effect: { kind: 'stat', target: 'foe', stat: 'spd', stages: -2, chance: 100 }, desc: "Sharply lowers foe's Sp. Def." }),
    // Poison
    m({ id: 'venom-sting', name: 'Venom Sting', type: 'poison', category: 'physical', power: 35, accuracy: 100, pp: 35, priority: 0, effect: { kind: 'status', status: 'poison', chance: 30 }, desc: 'May poison.' }),
    m({ id: 'toxic-sludge', name: 'Toxic Sludge', type: 'poison', category: 'special', power: 90, accuracy: 100, pp: 10, priority: 0, effect: { kind: 'status', status: 'poison', chance: 30 }, desc: 'May poison.' }),
    // Dragon
    m({ id: 'dragon-claw', name: 'Dragon Claw', type: 'dragon', category: 'physical', power: 80, accuracy: 100, pp: 15, priority: 0, desc: 'Slashes with draconic claws.' }),
    m({ id: 'dragon-pulse', name: 'Dragon Pulse', type: 'dragon', category: 'special', power: 85, accuracy: 100, pp: 10, priority: 0, desc: 'A shockwave of draconic energy.' }),
    m({ id: 'wyrm-tempest', name: 'Wyrm Tempest', type: 'dragon', category: 'special', power: 120, accuracy: 85, pp: 5, priority: 0, desc: 'A raging draconic storm.' }),
    // Fighting
    m({ id: 'palm-strike', name: 'Palm Strike', type: 'fighting', category: 'physical', power: 60, accuracy: 100, pp: 20, priority: 0, desc: 'A focused palm blow.' }),
    m({ id: 'rising-knee', name: 'Rising Knee', type: 'fighting', category: 'physical', power: 100, accuracy: 90, pp: 10, priority: 0, desc: 'A soaring knee strike.' }),
  ].map((mv) => [mv.id, mv]),
);

export function getMove(id: string): MoveDef {
  const mv = MOVES[id];
  if (!mv) throw new Error(`Unknown move ${id}`);
  return mv;
}
