import { getMove, type StatKey, type StatusId } from '../data/moves';
import { getSpecies, type BaseStats } from '../data/species';

export type Stats = BaseStats;

export interface MoveSlot {
  id: string;
  pp: number;
}

export interface Mon {
  uid: string;
  speciesId: string;
  level: number;
  xp: number;
  hp: number;
  stats: Stats; // stats.hp is max HP
  moves: MoveSlot[];
  status: StatusId | null;
}

export interface BattleMon extends Mon {
  stages: Record<StatKey, number>;
}

/** Fixed "individual value" for every creature keeps the game deterministic and fair. */
const IV = 15;
export const MAX_LEVEL = 50;
/** Global XP multiplier, calibrated so the full gauntlet lands the starter around Lv 36-40. */
export const XP_RATE = 7;

export function calcStats(speciesId: string, level: number): Stats {
  const b = getSpecies(speciesId).base;
  const other = (base: number) => Math.floor(((2 * base + IV) * level) / 100) + 5;
  return {
    hp: Math.floor(((2 * b.hp + IV) * level) / 100) + level + 10,
    atk: other(b.atk),
    def: other(b.def),
    spa: other(b.spa),
    spd: other(b.spd),
    spe: other(b.spe),
  };
}

/** Medium-fast growth curve: total XP needed to *be* level n. */
export function xpForLevel(n: number): number {
  return n <= 1 ? 0 : n ** 3;
}

export function levelFromXp(xp: number): number {
  let lv = 1;
  while (lv < MAX_LEVEL && xp >= xpForLevel(lv + 1)) lv++;
  return lv;
}

/** The (up to) four most recent moves a species knows at a level. */
export function movesAtLevel(speciesId: string, level: number): string[] {
  const learned: string[] = [];
  for (const [lv, id] of getSpecies(speciesId).learnset) {
    if (lv <= level && !learned.includes(id)) learned.push(id);
  }
  return learned.slice(-4);
}

let uidCounter = 0;
export function createMon(speciesId: string, level: number): Mon {
  const stats = calcStats(speciesId, level);
  return {
    uid: `${speciesId}-${Date.now().toString(36)}-${uidCounter++}`,
    speciesId,
    level,
    xp: xpForLevel(level),
    hp: stats.hp,
    stats,
    moves: movesAtLevel(speciesId, level).map((id) => ({ id, pp: getMove(id).pp })),
    status: null,
  };
}

export function toBattleMon(mon: Mon): BattleMon {
  return { ...structuredClone(mon), stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } };
}

export function fromBattleMon(b: BattleMon): Mon {
  const { stages: _stages, ...rest } = b;
  return structuredClone(rest);
}

/** XP gained for defeating `enemy`. */
export function xpReward(enemy: Mon, trainer: boolean): number {
  const sp = getSpecies(enemy.speciesId);
  return Math.max(1, Math.floor(((sp.xpYield * enemy.level) / 7) * (trainer ? 1.5 : 1) * XP_RATE));
}

/** Recompute stats for a new level/species, keeping damage taken constant. */
export function applyNewStats(mon: Mon, keepRatio = false): Stats {
  const old = mon.stats;
  const next = calcStats(mon.speciesId, mon.level);
  if (keepRatio) {
    mon.hp = Math.max(1, Math.round((mon.hp / old.hp) * next.hp));
  } else {
    mon.hp = Math.max(mon.hp > 0 ? 1 : 0, mon.hp + (next.hp - old.hp));
  }
  mon.stats = next;
  return next;
}

/** Moves a species learns exactly at `level` (level 0 = on evolving). */
export function movesLearnedAt(speciesId: string, level: number): string[] {
  return getSpecies(speciesId)
    .learnset.filter(([lv]) => lv === level)
    .map(([, id]) => id);
}
