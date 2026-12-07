import { create } from 'zustand';
import { getMove } from '../data/moves';
import { getSpecies } from '../data/species';
import { TYPE_COLORS } from '../data/types';
import { GAUNTLET, type GauntletStage } from '../engine/gauntlet';
import {
  applyNewStats,
  createMon,
  fromBattleMon,
  MAX_LEVEL,
  movesLearnedAt,
  toBattleMon,
  xpForLevel,
  xpReward,
  type BattleMon,
  type Mon,
  type Stats,
} from '../engine/stats';
import { chooseEnemyAction, monName, resolveTurn, type Action, type BattleEvent, type Side } from '../engine/turn';
import { moveVfx, planFor } from '../scene/vfx/vfxMap';
import * as sound from '../audio/soundEngine';
import { hitStop, shake, useCamera } from './cameraStore';
import { evoState, useFx } from './fxStore';
import { useGame } from './gameStore';
import { useParty } from './partyStore';
import { PLAYER_POS, ENEMY_POS } from '../scene/positions';
import { DUMMY_HP_MULT, type BattleStats } from '../world/training';

export type Phase = 'idle' | 'intro' | 'select' | 'busy' | 'learn' | 'evolve' | 'won' | 'lost' | 'fled';

/** Where the fight is staged. */
/** 'stadium' (gauntlet), 'training', or a biome backdrop key from world/biomes.ts such as 'meadow'. */
export type Backdrop = string;
/** normal: your partner, XP and HP persist. sim: rented creature, nothing persists. dummy: target practice. */
export type BattleMode = 'normal' | 'sim' | 'dummy';

export interface EncounterDef {
  stage: GauntletStage;
  source: 'gauntlet' | 'world';
  backdrop: Backdrop;
  mode?: BattleMode;
  /** Simulator: the creature you control instead of your partner. */
  rental?: Mon;
  /** Called once the battle is decided (before the player presses continue). */
  onFinish?: (stats: BattleStats) => void;
}

export interface HitFeed {
  id: number;
  side: Side;
  damage: number;
  mult: number;
  crit: boolean;
}

export interface StatGrowth {
  from: string;
  to: string;
  before: Stats;
  after: Stats;
}

interface BattleState {
  phase: Phase;
  stage: GauntletStage | null;
  wild: boolean;
  player: BattleMon | null;
  enemy: BattleMon | null;
  enemyIndex: number;
  enemyCount: number;
  fainted: Record<Side, boolean>;
  message: string;
  messageId: number;
  learn: { moveId: string } | null;
  evo: { from: string; to: string } | null;
  statGrowth: StatGrowth | null;
  source: 'gauntlet' | 'world';
  backdrop: Backdrop;
  mode: BattleMode;
  hits: HitFeed[];
  startBattle: (stageIndex: number) => void;
  startEncounter: (def: EncounterDef) => void;
  choose: (action: Action) => void;
  answerLearn: (index: number | null) => void;
  evoFinished: (cancelled: boolean) => void;
  closeStatGrowth: () => void;
  leave: () => void;
}

// ---------- async plumbing ----------
let skip: (() => void) | null = null;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Wait `ms`, or less if the player presses advance. */
function waitSkippable(ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(done, ms);
    function done() {
      clearTimeout(timer);
      if (skip === done) skip = null;
      resolve();
    }
    skip = done;
  });
}

export function advanceMessage() {
  skip?.();
}

let actionResolver: ((a: Action) => void) | null = null;
let learnResolver: ((i: number | null) => void) | null = null;
let evoResolver: ((cancelled: boolean) => void) | null = null;
let growthResolver: (() => void) | null = null;
let battleToken = 0;

class BattleAborted extends Error {}

export const positionOf = (side: Side) => (side === 'player' ? PLAYER_POS : ENEMY_POS);

export const useBattle = create<BattleState>((set, get) => {
  let token = 0;
  const alive = () => {
    if (token !== battleToken) throw new BattleAborted();
  };

  const say = async (text: string, hold = 650) => {
    alive();
    set((s) => ({ message: text, messageId: s.messageId + 1 }));
    sound.sfx.text();
    await waitSkippable(260 + text.length * 22 + hold);
    alive();
  };

  const nameOf = (side: Side) => {
    const s = get();
    const mon = side === 'player' ? s.player : s.enemy;
    return mon ? monName(mon, side, s.wild) : '';
  };
  const other = (side: Side): Side => (side === 'player' ? 'enemy' : 'player');
  const fx = () => useFx.getState();
  const cam = (shot: Parameters<ReturnType<typeof useCamera.getState>['setShot']>[0]) => useCamera.getState().setShot(shot);

  const patchMon = (side: Side, patch: Partial<BattleMon>) =>
    set((s) => {
      const mon = side === 'player' ? s.player : s.enemy;
      if (!mon) return {};
      return { [side]: { ...mon, ...patch } } as Partial<BattleState>;
    });

  let lastMoveImpactMs = 0;
  let hitId = 0;
  let stats: BattleStats = { outcome: 'lost', turns: 0, itemsUsed: 0, hpRatio: 0, hits: 0, superHits: 0 };
  let def: EncounterDef | null = null;
  const finish = (outcome: BattleStats['outcome']) => {
    const p = get().player;
    stats.outcome = outcome;
    stats.hpRatio = p ? p.hp / p.stats.hp : 0;
    def?.onFinish?.({ ...stats });
  };

  async function playEvent(ev: BattleEvent) {
    alive();
    switch (ev.kind) {
      case 'log':
        await say(ev.text);
        break;
      case 'use': {
        const move = getMove(ev.moveId === 'struggle' ? 'tackle' : ev.moveId);
        const plan = moveVfx(move);
        const target = move.category === 'status' && move.effect?.kind === 'stat' && move.effect.target === 'self' ? ev.side : other(ev.side);
        cam(ev.side === 'player' ? 'actionPlayer' : 'actionEnemy');
        await sleep(350);
        alive();
        fx().anim(ev.side, plan.kind === 'impact' ? 'attack' : move.category === 'status' && target === ev.side ? 'buff' : 'special');
        sound.sfx.move(move.type, positionOf(ev.side), move.category);
        fx().spawn(plan.kind, ev.side, target, plan.color, plan.duration);
        lastMoveImpactMs = plan.duration * plan.impactAt * 1000;
        if (move.category === 'status') {
          await sleep(plan.duration * 1000 * 0.9);
        } else {
          await sleep(lastMoveImpactMs);
        }
        alive();
        break;
      }
      case 'hit': {
        if (ev.typeMult === 0) {
          cam(ev.side === 'player' ? 'impactPlayer' : 'impactEnemy');
          await sleep(300);
          break;
        }
        cam(ev.side === 'player' ? 'impactPlayer' : 'impactEnemy');
        const strong = ev.crit || ev.typeMult > 1;
        hitStop(strong ? 120 : 70);
        shake(strong ? 0.55 : ev.typeMult < 1 ? 0.15 : 0.3);
        fx().anim(ev.side, 'hit');
        sound.sfx.hit(ev.typeMult, ev.crit, positionOf(ev.side));
        patchMon(ev.side, { hp: ev.hpAfter });
        set((st) => ({ hits: [...st.hits.slice(-5), { id: ++hitId, side: ev.side, damage: ev.damage, mult: ev.typeMult, crit: ev.crit }] }));
        if (ev.side === 'enemy') {
          stats.hits++;
          if (ev.typeMult > 1) stats.superHits++;
        }
        await sleep(650);
        alive();
        cam('wide');
        break;
      }
      case 'miss':
        fx().anim(other(ev.side), 'dodge');
        sound.sfx.miss();
        await sleep(400);
        break;
      case 'status': {
        const color = ev.status === 'burn' ? TYPE_COLORS.fire : ev.status === 'poison' ? TYPE_COLORS.poison : TYPE_COLORS.electric;
        fx().spawn('statusCloud', ev.side, ev.side, color, 1.0);
        sound.sfx.status(positionOf(ev.side));
        patchMon(ev.side, { status: ev.status });
        await sleep(500);
        break;
      }
      case 'stat': {
        const plan = planFor(ev.stages > 0 ? 'buff' : 'debuff', ev.stages > 0 ? '#ff6a3d' : '#5aa0ff');
        fx().spawn(plan.kind, ev.side, ev.side, plan.color, plan.duration);
        if (ev.stages > 0) sound.sfx.statUp();
        else sound.sfx.statDown();
        set((s) => {
          const mon = ev.side === 'player' ? s.player : s.enemy;
          if (!mon) return {};
          return { [ev.side]: { ...mon, stages: { ...mon.stages, [ev.stat]: Math.max(-6, Math.min(6, mon.stages[ev.stat] + ev.stages)) } } } as Partial<BattleState>;
        });
        await sleep(600);
        break;
      }
      case 'tick':
        fx().anim(ev.side, 'hit');
        sound.sfx.hit(1, false, positionOf(ev.side));
        patchMon(ev.side, { hp: ev.hpAfter });
        await sleep(500);
        break;
      case 'heal':
        fx().spawn('heal', ev.side, ev.side, '#7dffa8', 1.2);
        sound.sfx.heal();
        patchMon(ev.side, { hp: ev.hpAfter });
        await sleep(700);
        break;
      case 'faint':
        cam(ev.side === 'player' ? 'impactPlayer' : 'impactEnemy');
        sound.cry(get()[ev.side]!.speciesId, positionOf(ev.side), 0.7);
        await sleep(450);
        fx().anim(ev.side, 'faint');
        sound.sfx.faint(positionOf(ev.side));
        set((s) => ({ fainted: { ...s.fainted, [ev.side]: true } }));
        await sleep(1000);
        cam('wide');
        break;
      case 'flee':
        if (ev.success) sound.sfx.run();
        await sleep(200);
        break;
    }
  }

  async function learnMove(moveId: string) {
    const s = get();
    const p = s.player!;
    if (p.moves.some((m) => m.id === moveId)) return;
    const pname = nameOf('player');
    const mname = getMove(moveId).name.toUpperCase();
    if (p.moves.length < 4) {
      patchMon('player', { moves: [...p.moves, { id: moveId, pp: getMove(moveId).pp }] });
      sound.sfx.learn();
      await say(`${pname} learned ${mname}!`, 900);
      return;
    }
    await say(`${pname} wants to learn ${mname}. But ${pname} already knows four moves.`);
    set({ phase: 'learn', learn: { moveId } });
    const idx = await new Promise<number | null>((r) => (learnResolver = r));
    alive();
    set({ phase: 'busy', learn: null });
    if (idx === null) {
      await say(`${pname} did not learn ${mname}.`);
      return;
    }
    const old = getMove(get().player!.moves[idx].id).name.toUpperCase();
    const moves = [...get().player!.moves];
    moves[idx] = { id: moveId, pp: getMove(moveId).pp };
    patchMon('player', { moves });
    await say('1, 2, and... Poof!', 400);
    sound.sfx.learn();
    await say(`${pname} forgot ${old} and learned ${mname}!`, 900);
  }

  async function gainXp(defeated: BattleMon) {
    const stage = get().stage!;
    const gain = xpReward(defeated, stage.kind !== 'wild');
    const pname = nameOf('player');
    await say(`${pname} gained ${gain} EXP. Points!`, 300);
    let target = get().player!.xp + gain;
    while (true) {
      alive();
      const p = get().player!;
      const next = xpForLevel(p.level + 1);
      if (p.level < MAX_LEVEL && target >= next) {
        sound.sfx.xpFill();
        patchMon('player', { xp: next });
        await sleep(700);
        const leveled: Mon = structuredClone(get().player!);
        leveled.level += 1;
        applyNewStats(leveled);
        patchMon('player', { level: leveled.level, stats: leveled.stats, hp: leveled.hp });
        sound.sfx.levelUp();
        fx().anim('player', 'buff');
        await say(`${pname} grew to Lv. ${leveled.level}!`, 800);
        for (const id of movesLearnedAt(leveled.speciesId, leveled.level)) await learnMove(id);
      } else {
        target = Math.min(target, xpForLevel(MAX_LEVEL));
        sound.sfx.xpFill();
        patchMon('player', { xp: target });
        await sleep(800);
        break;
      }
    }
  }

  async function maybeEvolve() {
    const p = get().player!;
    const sp = getSpecies(p.speciesId);
    const party = useParty.getState();
    if (!sp.evolvesTo || !sp.evoLevel || p.level < sp.evoLevel || p.level <= party.evoCancelledAt) return;
    const from = sp.id;
    const to = sp.evolvesTo;
    const fromName = sp.name.toUpperCase();
    set({ phase: 'evolve', evo: { from, to } });
    cam('evo');
    await sleep(900);
    await say(`What? ${fromName} is evolving!`, 400);
    set({ message: 'Press B / Esc to stop the evolution...', messageId: get().messageId + 1 });
    evoState.active = true;
    const cancelled = await new Promise<boolean>((r) => (evoResolver = r));
    alive();
    if (cancelled) {
      useParty.getState().setEvoCancelled(p.level);
      evoState.active = false;
      await say(`Huh? ${fromName} stopped evolving!`, 900);
      set({ evo: null, phase: 'busy' });
      return;
    }
    const mon: Mon = structuredClone(get().player!);
    const before = { ...mon.stats };
    mon.speciesId = to;
    applyNewStats(mon);
    patchMon('player', { speciesId: to, stats: mon.stats, hp: mon.hp });
    await say(`Congratulations! Your ${fromName} evolved into ${getSpecies(to).name.toUpperCase()}!`, 1300);
    set({ statGrowth: { from, to, before, after: mon.stats } });
    await new Promise<void>((r) => (growthResolver = r));
    alive();
    set({ statGrowth: null, evo: null, phase: 'busy' });
    evoState.active = false;
    for (const id of movesLearnedAt(to, 0)) await learnMove(id);
    for (const id of movesLearnedAt(to, mon.level)) await learnMove(id);
  }

  async function sendOutEnemy(mon: Mon, first: boolean) {
    const s = get();
    const ename = getSpecies(mon.speciesId).name.toUpperCase();
    // Wild creatures are already there; a trainer's creature only appears once it's sent out.
    set({ enemy: toBattleMon(mon), fainted: { ...s.fainted, enemy: !s.wild } });
    if (s.wild) {
      fx().anim('enemy', 'enter');
      sound.cry(mon.speciesId, ENEMY_POS);
      await say(`A wild ${ename} appeared!`, 500);
      return;
    }
    await say(`${s.stage!.trainer} sent out ${ename}!`, 200);
    set((st) => ({ fainted: { ...st.fainted, enemy: false } }));
    fx().anim('enemy', 'enter');
    sound.sfx.sendOut();
    await sleep(350);
    sound.cry(mon.speciesId, ENEMY_POS);
    await sleep(first ? 500 : 700);
  }

  async function run(d: EncounterDef) {
    def = d;
    const stage = d.stage;
    const mode = d.mode ?? 'normal';
    const party = useParty.getState();
    const me = mode === 'sim' && d.rental ? d.rental : party.mon;
    if (!stage || !me) return;
    stats = { outcome: 'lost', turns: 0, itemsUsed: 0, hpRatio: 0, hits: 0, superHits: 0 };
    const enemies = stage.party.map((p) => {
      const m = createMon(p.species, p.level);
      if (mode === 'dummy') {
        m.stats = { ...m.stats, hp: m.stats.hp * DUMMY_HP_MULT };
        m.hp = m.stats.hp;
      }
      return m;
    });
    fx().clear();
    set({
      phase: 'intro',
      stage,
      wild: stage.kind === 'wild',
      source: d.source,
      backdrop: d.backdrop,
      mode,
      hits: [],
      player: toBattleMon(me),
      enemy: null,
      enemyIndex: 0,
      enemyCount: enemies.length,
      fainted: { player: true, enemy: true },
      learn: null,
      evo: null,
      statGrowth: null,
      message: '',
    });
    sound.music.battle(stage.kind === 'champion');
    const persist = mode === 'normal';
    const canRun = stage.kind === 'wild' || mode !== 'normal';
    cam('intro');
    await sleep(600);
    await say(stage.intro, 500);
    await sendOutEnemy(enemies[0], true);

    cam('overShoulder');
    await say(`Go! ${getSpecies(me.speciesId).name.toUpperCase()}!`, 200);
    set((s) => ({ fainted: { ...s.fainted, player: false } }));
    fx().anim('player', 'enter');
    sound.sfx.sendOut();
    await sleep(350);
    sound.cry(me.speciesId, PLAYER_POS);
    await sleep(600);

    let enemyIdx = 0;
    while (true) {
      alive();
      const s = get();
      const p = s.player!;
      const e = s.enemy!;
      sound.setLowHp(p.hp > 0 && p.hp / p.stats.hp <= 0.2);
      cam('overShoulder');
      set({ phase: 'select', message: `What will ${nameOf('player')} do?`, messageId: s.messageId + 1 });
      const action = await new Promise<Action>((r) => (actionResolver = r));
      alive();
      set({ phase: 'busy' });
      if (action.kind === 'item') {
        stats.itemsUsed++;
        if (persist) useParty.getState().usePotion();
      }
      if (action.kind === 'run' && !canRun) {
        await say("No! There's no running from a trainer battle!");
        continue;
      }
      stats.turns++;
      const usable = p.moves.some((m) => m.pp > 0);
      const playerAction: Action = action.kind === 'move' && !usable ? { kind: 'struggle' } : action;
      const result = resolveTurn({
        player: p,
        enemy: e,
        playerAction,
        enemyAction: mode === 'dummy' ? { kind: 'wait' } : chooseEnemyAction(e, p, Math.random),
        wild: s.wild,
        rng: Math.random,
      });
      // PP usage is visible immediately.
      patchMon('player', { moves: result.player.moves });
      patchMon('enemy', { moves: result.enemy.moves });
      const enemyHpBefore = e.hp;
      for (const ev of result.events) await playEvent(ev);
      set((st) => ({
        player: { ...result.player, xp: st.player!.xp },
        enemy: result.enemy,
      }));
      if (mode === 'dummy' && result.enemy.hp > 0 && !result.fled) {
        const dealt = enemyHpBefore - result.enemy.hp;
        const hit = [...result.events].reverse().find((x) => x.kind === 'hit' && x.side === 'enemy');
        if (hit && hit.kind === 'hit') {
          const eff = hit.typeMult === 0 ? 'no effect' : hit.typeMult > 1 ? `super effective x${hit.typeMult}` : hit.typeMult < 1 ? `resisted x${hit.typeMult}` : 'neutral x1';
          await say(`Rig reading: ${dealt} damage (${eff}${hit.crit ? ', critical hit' : ''}).`, 900);
        } else await say('Rig reading: no damage dealt.', 500);
        const en = get().enemy!;
        patchMon('enemy', { hp: en.stats.hp, stages: { ...en.stages, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, status: null });
      }
      sound.setLowHp(result.player.hp > 0 && result.player.hp / result.player.stats.hp <= 0.2);

      if (result.fled) {
        sound.setLowHp(false);
        set({ phase: 'fled' });
        if (persist) useParty.getState().setMon(fromBattleMon(get().player!));
        finish('fled');
        await sleep(500);
        get().leave();
        return;
      }

      if (result.player.hp <= 0) {
        sound.setLowHp(false);
        sound.music.stop();
        sound.sfx.defeat();
        finish('lost');
        if (!persist) {
          await say(mode === 'sim' ? 'Simulation over. Nothing carries over to your real partner.' : 'Practice over.', 600);
          set({ phase: 'lost' });
          return;
        }
        await say('You have no more creatures that can fight!');
        await say(
          d.source === 'world'
            ? 'You hurried back to the Training Center, protecting your exhausted partner...'
            : 'You hurried back to the Healing Station, protecting your exhausted partner...',
          900,
        );
        const mon = fromBattleMon(get().player!);
        useParty.getState().setMon(mon);
        useParty.getState().heal();
        set({ phase: 'lost' });
        return;
      }

      if (result.enemy.hp <= 0) {
        if (persist) await gainXp(result.enemy);
        enemyIdx++;
        set({ enemyIndex: enemyIdx });
        if (enemyIdx < enemies.length) {
          await sendOutEnemy(enemies[enemyIdx], false);
          continue;
        }
        // Victory!
        sound.setLowHp(false);
        sound.music.victory();
        set({ phase: 'busy' });
        cam('wide');
        if (stage.trainer) {
          await say(`You defeated ${stage.trainer}!`, 600);
          if (stage.outro) await say(stage.outro, 900);
        }
        finish('won');
        if (persist) {
          await maybeEvolve();
          const final = fromBattleMon(get().player!);
          final.hp = Math.max(1, final.hp);
          useParty.getState().setMon(final);
          if (d.source === 'gauntlet') useParty.getState().advance(stage.reward);
          else useParty.getState().addPotions(stage.reward);
          if (stage.reward > 0) {
            await say(`You received ${stage.reward} Super Tonic${stage.reward > 1 ? 's' : ''}!`, 600);
          }
        } else {
          await say(mode === 'sim' ? 'Simulation complete! Nothing carries over to your real partner.' : 'Practice complete!', 700);
        }
        if (stage.kind === 'champion') {
          sound.music.stop();
          useGame.getState().setScreen('champion');
          set({ phase: 'idle' });
          return;
        }
        set({ phase: 'won', message: d.source === 'gauntlet' ? 'Victory! Return to the hub to continue the gauntlet.' : 'Victory!', messageId: get().messageId + 1 });
        return;
      }
    }
  }

  return {
    phase: 'idle',
    stage: null,
    wild: true,
    player: null,
    enemy: null,
    enemyIndex: 0,
    enemyCount: 0,
    fainted: { player: true, enemy: true },
    message: '',
    messageId: 0,
    learn: null,
    evo: null,
    statGrowth: null,
    source: 'gauntlet',
    backdrop: 'stadium',
    mode: 'normal',
    hits: [],

    startBattle: (stageIndex) => {
      const stage = GAUNTLET[stageIndex];
      if (stage) get().startEncounter({ stage, source: 'gauntlet', backdrop: 'stadium' });
    },
    startEncounter: (d) => {
      battleToken++;
      token = battleToken;
      useGame.getState().setScreen('battle');
      run(d).catch((err) => {
        if (!(err instanceof BattleAborted)) console.error(err);
      });
    },
    choose: (action) => {
      if (get().phase !== 'select' || !actionResolver) return;
      const r = actionResolver;
      actionResolver = null;
      sound.sfx.select();
      r(action);
    },
    answerLearn: (index) => {
      const r = learnResolver;
      learnResolver = null;
      r?.(index);
    },
    evoFinished: (cancelled) => {
      const r = evoResolver;
      evoResolver = null;
      r?.(cancelled);
    },
    closeStatGrowth: () => {
      const r = growthResolver;
      growthResolver = null;
      r?.();
    },
    leave: () => {
      battleToken++;
      sound.setLowHp(false);
      sound.music.stop();
      evoState.active = false;
      fx().clear();
      const toWorld = get().source === 'world';
      set({ phase: 'idle', enemy: null, player: null, stage: null, learn: null, evo: null, statGrowth: null, message: '', hits: [] });
      if (toWorld) {
        useGame.getState().setScreen('world');
        return;
      }
      useGame.getState().setScreen('hub');
      useCamera.getState().setShot('hub');
    },
  };
});
