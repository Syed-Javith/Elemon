import type { MoveDef, StatKey } from '../data/moves';
import { getSpecies } from '../data/species';
import { typeMultiplier } from '../data/types';
import type { BattleMon } from './stats';

export type Rng = () => number;

/** Stat-stage multiplier, stages clamped to [-6, 6]. */
export function stageMult(stage: number): number {
  const s = Math.max(-6, Math.min(6, stage));
  return s >= 0 ? (2 + s) / 2 : 2 / (2 - s);
}

/** floor(floor(floor(2L/5 + 2) * P * A / D) / 50) + 2 */
export function baseDamage(level: number, power: number, atk: number, def: number): number {
  return Math.floor(Math.floor(Math.floor((2 * level) / 5 + 2) * power * atk / def) / 50) + 2;
}

export interface Modifiers {
  stab: boolean;
  typeMult: number;
  crit: boolean;
  random: number; // 0.85 .. 1.0
  burnedPhysical: boolean;
}

export function applyModifiers(base: number, m: Modifiers): number {
  if (m.typeMult === 0) return 0;
  const mult = (m.stab ? 1.5 : 1) * m.typeMult * (m.crit ? 1.5 : 1) * m.random * (m.burnedPhysical ? 0.5 : 1);
  return Math.max(1, Math.floor(base * mult));
}

export function effectiveStat(mon: BattleMon, key: StatKey, ignore?: 'neg' | 'pos'): number {
  let stage = mon.stages[key];
  if (ignore === 'neg' && stage < 0) stage = 0;
  if (ignore === 'pos' && stage > 0) stage = 0;
  let v = mon.stats[key] * stageMult(stage);
  if (key === 'spe' && mon.status === 'paralyze') v *= 0.5;
  return Math.max(1, Math.floor(v));
}

export interface DamageResult {
  damage: number;
  typeMult: number;
  crit: boolean;
}

export function rollDamage(attacker: BattleMon, defender: BattleMon, move: MoveDef, rng: Rng): DamageResult {
  const defTypes = getSpecies(defender.speciesId).types;
  const typeMult = typeMultiplier(move.type, defTypes);
  if (typeMult === 0) return { damage: 0, typeMult, crit: false };
  const crit = rng() < (move.highCrit ? 1 / 8 : 1 / 24);
  const physical = move.category === 'physical';
  // Crits ignore the attacker's negative stages and the defender's positive stages.
  const atk = effectiveStat(attacker, physical ? 'atk' : 'spa', crit ? 'neg' : undefined);
  const def = effectiveStat(defender, physical ? 'def' : 'spd', crit ? 'pos' : undefined);
  const base = baseDamage(attacker.level, move.power, atk, def);
  const stab = getSpecies(attacker.speciesId).types.includes(move.type);
  const random = 0.85 + rng() * 0.15;
  const damage = applyModifiers(base, {
    stab,
    typeMult,
    crit,
    random,
    burnedPhysical: physical && attacker.status === 'burn',
  });
  return { damage, typeMult, crit };
}
