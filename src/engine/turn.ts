import { getMove, type MoveDef, type StatKey, type StatusId } from '../data/moves';
import { getSpecies } from '../data/species';
import { effectivenessText, typeMultiplier } from '../data/types';
import { effectiveStat, rollDamage, type Rng } from './damage';
import type { BattleMon } from './stats';

export type Side = 'player' | 'enemy';
/** `wait` does nothing (training dummies). */
export type Action = { kind: 'move'; index: number } | { kind: 'item'; item: 'potion' } | { kind: 'run' } | { kind: 'struggle' } | { kind: 'wait' };

export type BattleEvent =
  | { kind: 'log'; text: string }
  | { kind: 'use'; side: Side; moveId: string }
  | { kind: 'hit'; side: Side; damage: number; hpAfter: number; typeMult: number; crit: boolean; moveId: string }
  | { kind: 'miss'; side: Side }
  | { kind: 'status'; side: Side; status: StatusId }
  | { kind: 'stat'; side: Side; stat: StatKey; stages: number }
  | { kind: 'tick'; side: Side; status: StatusId; damage: number; hpAfter: number }
  | { kind: 'heal'; side: Side; amount: number; hpAfter: number }
  | { kind: 'faint'; side: Side }
  | { kind: 'flee'; success: boolean };

export interface TurnInput {
  player: BattleMon;
  enemy: BattleMon;
  playerAction: Action;
  enemyAction: Action;
  wild: boolean;
  rng: Rng;
}

export interface TurnResult {
  player: BattleMon;
  enemy: BattleMon;
  events: BattleEvent[];
  fled: boolean;
}

const STAT_NAMES: Record<StatKey, string> = {
  atk: 'Attack',
  def: 'Defense',
  spa: 'Sp. Atk',
  spd: 'Sp. Def',
  spe: 'Speed',
};

const STATUS_TEXT: Record<StatusId, string> = {
  burn: 'was burned!',
  poison: 'was poisoned!',
  paralyze: 'is paralyzed! It may be unable to move!',
};

export const POTION_FRACTION = 0.5;

export function monName(mon: BattleMon, side: Side, wild: boolean): string {
  const n = getSpecies(mon.speciesId).name.toUpperCase();
  return side === 'player' ? n : `${wild ? 'Wild' : 'Foe'} ${n}`;
}

/** Can `status` be inflicted on this creature? (type immunities) */
export function canInflict(target: BattleMon, status: StatusId): boolean {
  if (target.status || target.hp <= 0) return false;
  const types = getSpecies(target.speciesId).types;
  if (status === 'burn' && types.includes('fire')) return false;
  if (status === 'poison' && types.includes('poison')) return false;
  if (status === 'paralyze' && types.includes('electric')) return false;
  return true;
}

export function actionPriority(action: Action, mon: BattleMon): number {
  if (action.kind === 'item' || action.kind === 'run') return 10;
  if (action.kind === 'struggle' || action.kind === 'wait') return action.kind === 'wait' ? -10 : 0;
  return getMove(mon.moves[action.index].id).priority;
}

/** True when the player acts first. */
export function playerGoesFirst(p: BattleMon, pa: Action, e: BattleMon, ea: Action, rng: Rng): boolean {
  const pp = actionPriority(pa, p);
  const ep = actionPriority(ea, e);
  if (pp !== ep) return pp > ep;
  const ps = effectiveStat(p, 'spe');
  const es = effectiveStat(e, 'spe');
  if (ps !== es) return ps > es;
  return rng() < 0.5;
}

const STRUGGLE: MoveDef = {
  id: 'struggle', name: 'Struggle', type: 'normal', category: 'physical', power: 50, accuracy: 100, pp: 1, priority: 0, desc: '',
};

export function resolveTurn(input: TurnInput): TurnResult {
  const { rng, wild } = input;
  const mons: Record<Side, BattleMon> = { player: structuredClone(input.player), enemy: structuredClone(input.enemy) };
  const actions: Record<Side, Action> = { player: input.playerAction, enemy: input.enemyAction };
  const events: BattleEvent[] = [];
  const log = (text: string) => events.push({ kind: 'log', text });
  const name = (side: Side) => monName(mons[side], side, wild);
  const other = (side: Side): Side => (side === 'player' ? 'enemy' : 'player');
  let fled = false;

  const order: Side[] = playerGoesFirst(mons.player, actions.player, mons.enemy, actions.enemy, rng)
    ? ['player', 'enemy']
    : ['enemy', 'player'];

  const faintCheck = (side: Side) => {
    if (mons[side].hp <= 0) {
      mons[side].hp = 0;
      events.push({ kind: 'faint', side });
      log(`${name(side)} fainted!`);
      return true;
    }
    return false;
  };

  const applyStat = (side: Side, stat: StatKey, stages: number) => {
    const mon = mons[side];
    const before = mon.stages[stat];
    const after = Math.max(-6, Math.min(6, before + stages));
    if (after === before) {
      log(`${name(side)}'s ${STAT_NAMES[stat]} won't go any ${stages > 0 ? 'higher' : 'lower'}!`);
      return;
    }
    mon.stages[stat] = after;
    events.push({ kind: 'stat', side, stat, stages });
    const mag = Math.abs(stages) >= 2 ? ' sharply' : '';
    log(`${name(side)}'s ${STAT_NAMES[stat]}${mag} ${stages > 0 ? 'rose' : 'fell'}!`);
  };

  const applyStatus = (side: Side, status: StatusId, announceFail: boolean) => {
    if (!canInflict(mons[side], status)) {
      if (announceFail) log('But it failed!');
      return;
    }
    mons[side].status = status;
    events.push({ kind: 'status', side, status });
    log(`${name(side)} ${STATUS_TEXT[status]}`);
  };

  const doAction = (side: Side) => {
    const me = mons[side];
    const foeSide = other(side);
    const foe = mons[foeSide];
    const action = actions[side];
    if (me.hp <= 0) return;

    if (action.kind === 'wait') {
      log(`${name(side)} is bracing itself...`);
      return;
    }
    if (action.kind === 'run') {
      const chance = Math.min(1, 0.5 + (effectiveStat(me, 'spe') / Math.max(1, effectiveStat(foe, 'spe'))) * 0.35);
      const success = rng() < chance;
      events.push({ kind: 'flee', success });
      log(success ? 'Got away safely!' : "Couldn't get away!");
      fled = success;
      return;
    }
    if (action.kind === 'item') {
      const amount = Math.min(me.stats.hp - me.hp, Math.ceil(me.stats.hp * POTION_FRACTION));
      me.hp += amount;
      log(side === 'player' ? 'You used a Super Tonic!' : `The foe used a Super Tonic!`);
      events.push({ kind: 'heal', side, amount, hpAfter: me.hp });
      log(`${name(side)} recovered ${amount} HP!`);
      return;
    }

    if (me.status === 'paralyze' && rng() < 0.25) {
      log(`${name(side)} is paralyzed! It can't move!`);
      return;
    }

    let move: MoveDef;
    if (action.kind === 'struggle') {
      move = STRUGGLE;
      log(`${name(side)} has no moves left!`);
    } else {
      const slot = me.moves[action.index];
      move = getMove(slot.id);
      slot.pp = Math.max(0, slot.pp - 1);
    }

    log(`${name(side)} used ${move.name.toUpperCase()}!`);
    events.push({ kind: 'use', side, moveId: move.id });

    const selfTarget = move.category === 'status' && move.effect?.kind === 'stat' && move.effect.target === 'self';
    if (!selfTarget && rng() * 100 >= move.accuracy) {
      events.push({ kind: 'miss', side });
      log(`${name(side)}'s attack missed!`);
      return;
    }

    if (move.category === 'status') {
      const eff = move.effect;
      if (!eff) return;
      if (eff.kind === 'stat') {
        applyStat(eff.target === 'self' ? side : foeSide, eff.stat, eff.stages);
      } else {
        if (typeMultiplier(move.type, getSpecies(foe.speciesId).types) === 0) {
          log(`It doesn't affect ${name(foeSide)}...`);
          return;
        }
        applyStatus(foeSide, eff.status, true);
      }
      return;
    }

    const { damage, typeMult, crit } = rollDamage(me, foe, move, rng);
    if (typeMult === 0) {
      events.push({ kind: 'hit', side: foeSide, damage: 0, hpAfter: foe.hp, typeMult, crit: false, moveId: move.id });
      log(effectivenessText(0, name(foeSide))!);
      return;
    }
    foe.hp = Math.max(0, foe.hp - damage);
    events.push({ kind: 'hit', side: foeSide, damage, hpAfter: foe.hp, typeMult, crit, moveId: move.id });
    if (crit) log('A critical hit!');
    const effText = effectivenessText(typeMult, name(foeSide));
    if (effText) log(effText);
    if (action.kind === 'struggle') {
      const recoil = Math.max(1, Math.floor(me.stats.hp / 4));
      me.hp = Math.max(0, me.hp - recoil);
      events.push({ kind: 'tick', side, status: 'burn', damage: recoil, hpAfter: me.hp });
      log(`${name(side)} is hit with recoil!`);
    }
    if (faintCheck(foeSide)) {
      faintCheck(side);
      return;
    }
    const eff = move.effect;
    if (eff && rng() * 100 < eff.chance) {
      if (eff.kind === 'status') applyStatus(foeSide, eff.status, false);
      else applyStat(eff.target === 'self' ? side : foeSide, eff.stat, eff.stages);
    }
    faintCheck(side);
  };

  for (const side of order) {
    doAction(side);
    if (fled) break;
    if (mons.player.hp <= 0 || mons.enemy.hp <= 0) break;
  }

  // End-of-turn status damage.
  if (!fled) {
    for (const side of order) {
      const mon = mons[side];
      if (mon.hp <= 0 || mons[other(side)].hp <= 0) continue;
      if (mon.status === 'burn' || mon.status === 'poison') {
        const dmg = Math.max(1, Math.floor(mon.stats.hp / (mon.status === 'burn' ? 16 : 8)));
        mon.hp = Math.max(0, mon.hp - dmg);
        events.push({ kind: 'tick', side, status: mon.status, damage: dmg, hpAfter: mon.hp });
        log(`${name(side)} is hurt by its ${mon.status === 'burn' ? 'burn' : 'poison'}!`);
        faintCheck(side);
      }
    }
  }

  return { player: mons.player, enemy: mons.enemy, events, fled };
}

/** Simple AI: best expected damage, with some randomness and sensible status use. */
export function chooseEnemyAction(enemy: BattleMon, player: BattleMon, rng: Rng): Action {
  const usable = enemy.moves.map((m, i) => ({ m, i })).filter(({ m }) => m.pp > 0);
  if (usable.length === 0) return { kind: 'struggle' };
  if (rng() < 0.15) return { kind: 'move', index: usable[Math.floor(rng() * usable.length)].i };

  const myTypes = getSpecies(enemy.speciesId).types;
  const foeTypes = getSpecies(player.speciesId).types;
  let best = usable[0].i;
  let bestScore = -1;
  for (const { m, i } of usable) {
    const mv = getMove(m.id);
    let score: number;
    if (mv.category === 'status') {
      const eff = mv.effect!;
      if (eff.kind === 'status') {
        score = canInflict(player, eff.status) && typeMultiplier(mv.type, foeTypes) > 0 ? 45 : 0;
      } else {
        const target = eff.target === 'self' ? enemy : player;
        const stage = target.stages[eff.stat];
        score = eff.target === 'self' ? (stage < 2 ? 40 : 0) : stage > -2 ? 30 : 0;
      }
      score *= 0.6 + rng() * 0.6;
    } else {
      const atk = mv.category === 'physical' ? enemy.stats.atk : enemy.stats.spa;
      score =
        mv.power *
        typeMultiplier(mv.type, foeTypes) *
        (myTypes.includes(mv.type) ? 1.5 : 1) *
        (mv.accuracy / 100) *
        (atk / 100) *
        (0.85 + rng() * 0.3);
    }
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return { kind: 'move', index: best };
}
