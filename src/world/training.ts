// Training Center content: difficulty-scaled practice trainers, the battle simulator, target-practice
// dummies and conditional challenges. Pure config + helpers; the battle store runs the actual fights.
import { getSpecies, SPECIES } from '../data/species';
import { TYPE_IDS, typeMultiplier, type TypeId } from '../data/types';
import type { Rand } from './encounters';

export type Difficulty = 'easy' | 'normal' | 'hard';

export const DIFFICULTY: Record<Difficulty, { label: string; trainer: string; count: number; levelOffset: number[]; reward: number; pool: string[] }> = {
  easy: { label: 'Easy', trainer: 'Trainee Leo', count: 1, levelOffset: [-3], reward: 1, pool: ['gnawrat', 'featherpip', 'sproutling', 'drizzlet', 'emberkit'] },
  normal: { label: 'Normal', trainer: 'Instructor Sage', count: 2, levelOffset: [-1, 0], reward: 2, pool: ['sparkit', 'pebblor', 'gnawrat', 'featherpip', 'drizzlet', 'sproutling', 'emberkit'] },
  hard: { label: 'Hard', trainer: 'Master Kato', count: 3, levelOffset: [1, 2, 3], reward: 3, pool: ['pebblor', 'sparkit', 'wispook', 'cindhound', 'thornback', 'rivershell', 'blazefang'] },
};

/** Opposing team for a practice match, scaled to the player's level. */
export function trainingTeam(d: Difficulty, playerLevel: number, rand: Rand): { species: string; level: number }[] {
  const D = DIFFICULTY[d];
  const pool = [...D.pool];
  return D.levelOffset.map((off) => {
    const i = Math.floor(rand() * pool.length);
    const species = pool.splice(i, 1)[0] ?? D.pool[0];
    return { species, level: Math.max(2, Math.min(60, playerLevel + off)) };
  });
}

// ---------------------------------------------------------------- target practice

export interface DummyDef {
  id: string;
  type: TypeId;
  species: string; // model shown on the rig
  label: string;
}

/** One rig per defensive type profile worth practising against. */
export const DUMMIES: DummyDef[] = [
  { id: 'fire', type: 'fire', species: 'emberkit', label: 'Fire rig' },
  { id: 'water', type: 'water', species: 'drizzlet', label: 'Water rig' },
  { id: 'grass', type: 'grass', species: 'sproutling', label: 'Grass rig' },
  { id: 'electric', type: 'electric', species: 'sparkit', label: 'Electric rig' },
  { id: 'rock', type: 'rock', species: 'pebblor', label: 'Rock rig' },
  { id: 'ghost', type: 'ghost', species: 'wispook', label: 'Ghost / Poison rig' },
  { id: 'flying', type: 'flying', species: 'featherpip', label: 'Normal / Flying rig' },
  { id: 'dragon', type: 'dragon', species: 'serpentide', label: 'Water / Dragon rig' },
];

/** Plain-language matchup summary for a defender's types. */
export function matchupSummary(defender: readonly TypeId[]) {
  const weak: TypeId[] = [], resist: TypeId[] = [], immune: TypeId[] = [];
  for (const t of TYPE_IDS) {
    const m = typeMultiplier(t, defender);
    if (m === 0) immune.push(t);
    else if (m > 1) weak.push(t);
    else if (m < 1) resist.push(t);
  }
  return { weak, resist, immune };
}

/** HP multiplier for dummies so they survive a lot of hits; they also reset each turn. */
export const DUMMY_HP_MULT = 12;

// ---------------------------------------------------------------- challenges

export type ChallengeRule =
  | { kind: 'maxTurns'; n: number }
  | { kind: 'noItems' }
  | { kind: 'minHp'; ratio: number }
  | { kind: 'superEffectiveOnly' };

export interface ChallengeDef {
  id: string;
  title: string;
  desc: string;
  rule: ChallengeRule;
  /** Opponents relative to the player's level; species may be chosen for the matchup. */
  opponents: (playerLevel: number, playerTypes: readonly TypeId[], rand: Rand) => { species: string; level: number }[];
  reward: number; // first clear
  repeatReward: number;
}

const weakTo = (types: readonly TypeId[]) =>
  Object.values(SPECIES)
    .filter((s) => s.stage === 1 && types.some((t) => typeMultiplier(t, s.types) > 1))
    .map((s) => s.id);

export const CHALLENGES: ChallengeDef[] = [
  {
    id: 'swift-strike', title: 'Swift Strike', desc: 'Win within 3 turns.', rule: { kind: 'maxTurns', n: 3 },
    opponents: (lv) => [{ species: 'gnawrat', level: Math.max(2, lv - 2) }], reward: 2, repeatReward: 1,
  },
  {
    id: 'iron-will', title: 'Iron Will', desc: 'Beat two opponents without using a Super Tonic.', rule: { kind: 'noItems' },
    opponents: (lv, _t, r) => [{ species: r() < 0.5 ? 'featherpip' : 'sparkit', level: Math.max(2, lv - 1) }, { species: 'pebblor', level: Math.max(2, lv - 1) }],
    reward: 2, repeatReward: 1,
  },
  {
    id: 'untouchable', title: 'Untouchable', desc: 'Win with at least 60% of your HP left.', rule: { kind: 'minHp', ratio: 0.6 },
    opponents: (lv) => [{ species: 'sproutling', level: lv }], reward: 3, repeatReward: 1,
  },
  {
    id: 'type-master', title: 'Type Master', desc: 'Every hit you land must be super effective.', rule: { kind: 'superEffectiveOnly' },
    opponents: (lv, types, r) => {
      const pool = weakTo(types);
      const species = pool.length ? pool[Math.floor(r() * pool.length)] : 'gnawrat';
      return [{ species, level: Math.max(2, lv - 1) }];
    },
    reward: 3, repeatReward: 1,
  },
];

export interface BattleStats {
  outcome: 'won' | 'lost' | 'fled';
  turns: number;
  itemsUsed: number;
  hpRatio: number;
  hits: number;
  superHits: number;
}

export function challengePassed(rule: ChallengeRule, s: BattleStats): boolean {
  if (s.outcome !== 'won') return false;
  switch (rule.kind) {
    case 'maxTurns': return s.turns <= rule.n;
    case 'noItems': return s.itemsUsed === 0;
    case 'minHp': return s.hpRatio >= rule.ratio;
    case 'superEffectiveOnly': return s.hits > 0 && s.superHits === s.hits;
  }
}

export function ruleText(rule: ChallengeRule): string {
  switch (rule.kind) {
    case 'maxTurns': return `Win in ${rule.n} turns or fewer`;
    case 'noItems': return 'No Super Tonics allowed';
    case 'minHp': return `Finish with ${Math.round(rule.ratio * 100)}%+ HP`;
    case 'superEffectiveOnly': return 'Only super-effective hits';
  }
}

/** Every species can be rented in the simulator. */
export const SIM_SPECIES = Object.keys(SPECIES);
export const speciesTypes = (id: string) => getSpecies(id).types;
