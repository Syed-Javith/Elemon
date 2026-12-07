import type { MoveDef } from '../../data/moves';
import type { VfxKind } from '../../store/fxStore';
import { TYPE_COLORS } from '../../data/types';

export interface VfxPlan {
  kind: VfxKind;
  duration: number; // seconds
  impactAt: number; // fraction of duration when the hit lands
  color: string;
}

const BY_ID: Record<string, VfxKind> = {
  rockslide: 'rockFall',
  'boulder-crash': 'rockFall',
  'pebble-toss': 'rockFall',
  'leaf-shards': 'leafStorm',
  'petal-gale': 'leafStorm',
  'sky-dive': 'windRings',
  gust: 'windRings',
  'tide-crash': 'waterBeam',
  spark: 'lightning',
  'venom-sting': 'sludge',
  'frost-nip': 'iceShards',
  'glacier-crash': 'iceShards',
  'umbral-claw': 'shadowClaw',
  'night-ambush': 'shadowClaw',
  'astral-crush': 'psyRings',
};

const SPECIAL_BY_TYPE: Record<string, VfxKind> = {
  fire: 'fireball',
  water: 'waterBeam',
  grass: 'leafStorm',
  electric: 'lightning',
  ghost: 'shadowOrb',
  poison: 'sludge',
  dragon: 'dragonSwirl',
  flying: 'windRings',
  normal: 'energyBall',
  rock: 'rockFall',
  fighting: 'impact',
  ice: 'iceShards',
  dark: 'voidOrb',
  psychic: 'psyRings',
};

const DURATION: Record<VfxKind, [number, number]> = {
  fireball: [1.1, 0.6],
  waterBeam: [1.1, 0.4],
  leafStorm: [1.2, 0.6],
  lightning: [0.9, 0.3],
  shadowOrb: [1.2, 0.65],
  sludge: [1.1, 0.6],
  dragonSwirl: [1.3, 0.6],
  windRings: [1.0, 0.55],
  energyBall: [1.0, 0.55],
  rockFall: [1.2, 0.5],
  impact: [0.8, 0.3],
  buff: [1.1, 0.5],
  debuff: [1.1, 0.5],
  statusCloud: [1.2, 0.5],
  heal: [1.2, 0.5],
  iceShards: [1.1, 0.55],
  voidOrb: [1.2, 0.65],
  shadowClaw: [0.9, 0.45],
  psyRings: [1.2, 0.6],
};

export function planFor(kind: VfxKind, color: string): VfxPlan {
  const [duration, impactAt] = DURATION[kind];
  return { kind, duration, impactAt, color };
}

export function moveVfx(move: MoveDef): VfxPlan {
  const color = TYPE_COLORS[move.type];
  if (move.category === 'status') {
    const eff = move.effect;
    if (eff?.kind === 'stat') return planFor(eff.target === 'self' ? 'buff' : 'debuff', eff.target === 'self' ? '#ff6a3d' : '#5aa0ff');
    return planFor('statusCloud', color);
  }
  const kind = BY_ID[move.id] ?? (move.category === 'special' ? SPECIAL_BY_TYPE[move.type] : 'impact');
  return planFor(kind, color);
}
