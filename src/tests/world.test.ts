import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMon } from '../engine/stats';
import { useBattle } from '../store/battleStore';
import { useGame } from '../store/gameStore';
import { useParty } from '../store/partyStore';
import { explorationProgress, useWorld } from '../store/worldStore';
import { collisionFor } from '../world/collision';
import { ENCOUNTER, EncounterDirector, isRare, rollSpawn, spawnPoint, tableTotal } from '../world/encounters';
import { MEADOW, TRAINING_HALL } from '../world/meadow';
import { applyQuestEvent, QUESTS, replayHistory, type QuestBook } from '../world/quests';
import { getRegion, REGIONS } from '../world/regions';
import { rng, scatterFor } from '../world/scatter';
import { groundFor, makeGround } from '../world/terrain';
import { CHALLENGES, challengePassed, DIFFICULTY, trainingTeam, type BattleStats } from '../world/training';
import type { HabitatDef, V2 } from '../world/types';

const G = groundFor(MEADOW);

describe('world config', () => {
  it('defines eight regions with only Verdant Meadow playable', () => {
    expect(REGIONS).toHaveLength(8);
    expect(REGIONS.filter((r) => r.playable).map((r) => r.id)).toEqual(['verdant-meadow']);
    for (const r of REGIONS.filter((x) => !x.playable)) expect(r.unlock?.text).toBeTruthy();
    expect(getRegion('ember-highlands').name).toBe('Ember Highlands');
  });

  it('references only existing ids', () => {
    const locs = new Set(MEADOW.locations.map((l) => l.id));
    for (const h of MEADOW.habitats) expect(locs.has(h.id), h.id).toBe(true);
    for (const r of REGIONS) for (const t of r.unlock?.trainers ?? []) expect(MEADOW.npcs.some((n) => n.id === t), t).toBe(true);
    for (const n of MEADOW.npcs) if (n.team) expect(n.team.party.length).toBeGreaterThan(0);
    expect(MEADOW.locations.some((l) => l.hidden)).toBe(true);
    expect(MEADOW.buildings.find((b) => b.enter === 'training')).toBeTruthy();
  });
});

describe('terrain', () => {
  it('is deterministic', () => {
    const a = makeGround(MEADOW), b = makeGround(MEADOW);
    for (const [x, z] of [[0, 0], [30, 40], [-70, -60], [51, -16]] as V2[]) expect(a.height(x, z)).toBe(b.height(x, z));
  });

  it('flattens the village, carves the river and raises the borders', () => {
    expect(Math.abs(G.height(0, 22) - 0.25)).toBeLessThan(0.3);
    expect(G.water(MEADOW.river.points[3][0], MEADOW.river.points[3][1])).toBe(true);
    expect(G.height(MEADOW.river.points[3][0], MEADOW.river.points[3][1])).toBeLessThan(-0.9);
    expect(G.height(MEADOW.size + 10, 0)).toBeGreaterThan(8);
    expect(G.onBridge(MEADOW.bridges[0].pos[0], MEADOW.bridges[0].pos[1])).toBe(true);
  });
});

describe('scatter', () => {
  const sc = scatterFor(MEADOW);
  it('is deterministic for a seed', () => {
    const again = scatterFor(MEADOW);
    expect(again.trees.length).toBe(sc.trees.length);
    expect(again.trees[5]).toEqual(sc.trees[5]);
  });
  it('keeps trees off paths, water and the village square', () => {
    expect(sc.trees.length).toBeGreaterThan(200);
    for (const t of sc.trees) {
      expect(G.path(t.x, t.z)).toBeGreaterThan(1);
      expect(G.water(t.x, t.z)).toBe(false);
    }
    expect(sc.trees.some((t) => Math.hypot(t.x, t.z - 22) < 12)).toBe(false);
    expect(sc.tallGrass.length).toBeGreaterThan(1000);
  });
});

describe('collision', () => {
  const col = collisionFor('meadow');
  it('blocks buildings and water but lets you walk the street and the bridge', () => {
    const tc = MEADOW.buildings.find((b) => b.id === 'training')!;
    expect(col.blocked(tc.pos[0], tc.pos[1], 0.4)).toBe(true);
    expect(col.blocked(0, 17, 0.4)).toBe(false);
    const r = MEADOW.river.points[3];
    expect(col.blocked(r[0], r[1], 0.4)).toBe(true);
    const br = MEADOW.bridges[0].pos;
    expect(col.blocked(br[0], br[1], 0.4)).toBe(false);
  });

  it('slides along walls instead of passing through', () => {
    // walk east into the Training Center front wall (x = 11.5) at an angle
    let p: V2 = [9, 4];
    for (let i = 0; i < 60; i++) p = col.move(p[0], p[1], 0.1, 0.05, 0.38);
    expect(p[0]).toBeLessThan(11.5);
    expect(p[1]).toBeGreaterThan(5.5); // slid sideways
  });

  it('keeps the player inside the Training Center hall', () => {
    const hall = collisionFor('training');
    let p: V2 = [0, 0];
    for (let i = 0; i < 400; i++) p = hall.move(p[0], p[1], 0.2, 0, 0.38);
    expect(p[0]).toBeLessThan(TRAINING_HALL.halfX);
    expect(hall.blocked(...TRAINING_HALL.entry, 0.38)).toBe(false);
  });

  it('every NPC and interactable stands on reachable ground', () => {
    // training-hall NPCs are themselves solid, so only outdoor NPCs are checked here
    for (const n of MEADOW.npcs.filter((x) => x.area === 'meadow')) expect(col.blocked(n.pos[0], n.pos[1], 0.05), n.id).toBe(false);
    const hall = collisionFor('training');
    // every interactable has a free spot within its trigger radius
    for (const it of MEADOW.interactables) {
      const c = collisionFor(it.area);
      const reachable = [0.5, 0.7, 0.9].some((k) =>
        Array.from({ length: 16 }, (_, i) => (i / 16) * Math.PI * 2).some(
          (a) => !c.blocked(it.pos[0] + Math.cos(a) * it.radius * k, it.pos[1] + Math.sin(a) * it.radius * k, 0.38),
        ),
      );
      expect(reachable, it.id).toBe(true);
    }
    expect(hall.blocked(...TRAINING_HALL.entry, 0.38)).toBe(false);
    expect(col.blocked(...MEADOW.spawn, 0.38)).toBe(false);
    expect(col.blocked(...TRAINING_HALL.exitTo, 0.38)).toBe(false);
  });
});

describe('encounters', () => {
  const hab: HabitatDef = {
    id: 'test', name: 'Test', kind: 'grass', center: [0, 0], radius: 10, maxActive: 2,
    table: [
      { species: 'gnawrat', minLevel: 2, maxLevel: 4, weight: 60 },
      { species: 'featherpip', minLevel: 3, maxLevel: 5, weight: 34 },
      { species: 'sparkit', minLevel: 5, maxLevel: 6, weight: 6 },
    ],
  };

  it('rolls species by weight with levels in range and flags rares', () => {
    const r = rng(7);
    const counts: Record<string, number> = {};
    for (let i = 0; i < 5000; i++) {
      const { entry, level } = rollSpawn(hab.table, r);
      counts[entry.species] = (counts[entry.species] ?? 0) + 1;
      expect(level).toBeGreaterThanOrEqual(entry.minLevel);
      expect(level).toBeLessThanOrEqual(entry.maxLevel);
    }
    expect(tableTotal(hab.table)).toBe(100);
    expect(counts.gnawrat / 5000).toBeCloseTo(0.6, 1);
    expect(counts.sparkit / 5000).toBeLessThan(0.1);
    expect(isRare(hab.table[2], hab.table)).toBe(true);
    expect(isRare(hab.table[0], hab.table)).toBe(false);
  });

  it('never spawns on top of the player', () => {
    const r = rng(3);
    for (let i = 0; i < 200; i++) {
      const p = spawnPoint(hab, [0, 0], r, () => true);
      if (p) expect(Math.hypot(p[0], p[1])).toBeGreaterThanOrEqual(ENCOUNTER.minSpawnDist);
    }
  });

  it('respects habitat limits, cooldowns and the post-battle grace period', () => {
    const d = new EncounterDirector([hab], rng(11));
    const far: V2 = [0, 9.9];
    for (let t = 0; t < 30; t += 0.5) d.update(t, far, () => true);
    expect(d.spawns.length).toBe(2);
    const s = d.spawns[0];
    d.consume(s.uid, 30);
    expect(d.spawns.length).toBe(1);
    d.update(30.5, far, () => true);
    expect(d.spawns.length).toBe(1); // still cooling down
    // standing on a creature during the grace period doesn't trigger it
    const other = d.spawns[0];
    expect(d.step(0.016, 31, [other.x, other.z], () => true)).toBeNull();
    expect(d.step(0.016, 30 + ENCOUNTER.postBattleGrace + 0.1, [other.x, other.z], () => true)?.uid).toBe(other.uid);
    for (let t = 31; t < 31 + ENCOUNTER.respawnMax + 4; t += 0.5) d.update(t, far, () => true);
    expect(d.spawns.length).toBe(2);
  });

  it('despawns creatures when the player is far away', () => {
    const d = new EncounterDirector([hab], rng(2));
    for (let t = 0; t < 10; t += 0.5) d.update(t, [0, 9], () => true);
    expect(d.spawns.length).toBeGreaterThan(0);
    d.update(11, [200, 200], () => true);
    expect(d.spawns.length).toBe(0);
  });
});

describe('quests', () => {
  it('gates quests behind requirements and completes objectives', () => {
    let book: QuestBook = {};
    let r = applyQuestEvent(book, 'enter:training');
    expect(r.book['training-day']).toBeUndefined(); // not available yet
    r = applyQuestEvent(r.book, 'talk:prof-hazel');
    expect(r.completed.map((q) => q.id)).toEqual(['first-steps']);
    book = r.book;
    book = applyQuestEvent(book, 'enter:training').book;
    r = applyQuestEvent(book, 'train');
    expect(r.completed.map((q) => q.id)).toContain('training-day');
  });

  it('counts distinct species only once', () => {
    let book = applyQuestEvent({}, 'talk:prof-hazel').book;
    for (const e of ['seen:gnawrat', 'seen:gnawrat', 'seen:featherpip', 'seen:sparkit']) book = applyQuestEvent(book, e).book;
    expect(book['field-research'].counts.species).toBe(3);
    const r = applyQuestEvent(book, 'seen:pebblor');
    expect(r.completed.map((q) => q.id)).toContain('field-research');
  });

  it('replays remembered events for quests that unlock later', () => {
    const book = applyQuestEvent({}, 'talk:prof-hazel').book;
    const r = replayHistory(book, ['discover:whispering-clearing', 'discover:mossy-grotto']);
    expect(r.completed.map((q) => q.id).sort()).toEqual(['hidden-depths', 'into-the-woods']);
    expect(r.book['meadow-explorer'].counts.all).toBe(2);
  });

  it('every quest objective can be reached by a real event source', () => {
    const ids = new Set([...MEADOW.npcs.map((n) => n.id), ...MEADOW.locations.map((l) => l.id)]);
    for (const q of QUESTS)
      for (const o of q.objectives) {
        const [, arg] = o.event.split(':');
        if (arg && arg !== '*' && !o.event.startsWith('enter:')) expect(ids.has(arg), o.event).toBe(true);
      }
  });
});

describe('training rules', () => {
  it('scales practice teams to the player level', () => {
    for (const d of ['easy', 'normal', 'hard'] as const) {
      const team = trainingTeam(d, 20, rng(1));
      expect(team).toHaveLength(DIFFICULTY[d].count);
      team.forEach((m, i) => expect(m.level).toBe(Math.max(2, 20 + DIFFICULTY[d].levelOffset[i])));
    }
  });

  it('checks challenge conditions', () => {
    const base: BattleStats = { outcome: 'won', turns: 3, itemsUsed: 0, hpRatio: 0.7, hits: 2, superHits: 2 };
    const by = (id: string) => CHALLENGES.find((c) => c.id === id)!.rule;
    expect(challengePassed(by('swift-strike'), base)).toBe(true);
    expect(challengePassed(by('swift-strike'), { ...base, turns: 4 })).toBe(false);
    expect(challengePassed(by('iron-will'), { ...base, itemsUsed: 1 })).toBe(false);
    expect(challengePassed(by('untouchable'), { ...base, hpRatio: 0.5 })).toBe(false);
    expect(challengePassed(by('type-master'), { ...base, superHits: 1 })).toBe(false);
    expect(challengePassed(by('swift-strike'), { ...base, outcome: 'lost' })).toBe(false);
  });
});

describe('world progress store', () => {
  beforeEach(() => useWorld.getState().reset());
  it('tracks discoveries and exploration percentage', () => {
    expect(useWorld.getState().discover('brookhollow')).toBe(true);
    expect(useWorld.getState().discover('brookhollow')).toBe(false);
    expect(explorationProgress(useWorld.getState().discovered)).toBeCloseTo(1 / MEADOW.locations.length);
  });
  it('fire() completes quests and catches up remembered events', () => {
    useWorld.getState().fire('discover:whispering-clearing');
    const done = useWorld.getState().fire('talk:prof-hazel');
    expect(done.map((q) => q.id)).toEqual(expect.arrayContaining(['first-steps', 'into-the-woods']));
  });
});

// ---------------------------------------------------------------- battles started from the world

async function autoplay(pick: () => { kind: 'move'; index: number } | { kind: 'run' } = () => ({ kind: 'move', index: 0 })) {
  for (let i = 0; i < 3000; i++) {
    await vi.advanceTimersByTimeAsync(250);
    const s = useBattle.getState();
    if (s.phase === 'select') s.choose(pick());
    else if (s.phase === 'learn') s.answerLearn(null);
    else if (s.phase === 'evolve') s.statGrowth ? s.closeStatGrowth() : s.evoFinished(true);
    else if (s.phase === 'won' || s.phase === 'lost' || s.phase === 'fled') return s.phase;
  }
  return 'timeout';
}

describe('world battles (integration)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockImplementation(() => 0.5);
    useParty.getState().chooseStarter('emberkit');
    useGame.getState().setScreen('world');
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const stage = (species: string, level: number, kind: 'wild' | 'trainer' = 'wild') => ({
    id: 0, kind, title: 'Test field', trainer: kind === 'trainer' ? 'Tester' : undefined, intro: 'Go!', party: [{ species, level }], reward: kind === 'trainer' ? 2 : 0,
  });

  it('a wild battle gives EXP, keeps the gauntlet untouched and returns to the world', async () => {
    useParty.setState({ mon: createMon('infernox', 30) });
    const xp0 = useParty.getState().mon!.xp;
    const onFinish = vi.fn();
    useBattle.getState().startEncounter({ stage: stage('gnawrat', 3), source: 'world', backdrop: 'meadow', onFinish });
    expect(useGame.getState().screen).toBe('battle');
    expect(await autoplay()).toBe('won');
    useBattle.getState().leave();
    expect(useGame.getState().screen).toBe('world');
    expect(useParty.getState().mon!.xp).toBeGreaterThan(xp0);
    expect(useParty.getState().stage).toBe(0);
    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'won' }));
  });

  it('a trainer win in the world pays Tonics', async () => {
    useParty.setState({ mon: createMon('infernox', 30), potions: 1 });
    useBattle.getState().startEncounter({ stage: stage('gnawrat', 3, 'trainer'), source: 'world', backdrop: 'meadow' });
    expect(await autoplay()).toBe('won');
    expect(useParty.getState().potions).toBe(3);
    useBattle.getState().leave();
  });

  it('simulation battles never change your partner', async () => {
    const mon = useParty.getState().mon!;
    useBattle.getState().startEncounter({ stage: stage('gnawrat', 3, 'trainer'), source: 'world', backdrop: 'training', mode: 'sim', rental: createMon('wyrmlord', 50) });
    await vi.advanceTimersByTimeAsync(2000);
    expect(useBattle.getState().player!.speciesId).toBe('wyrmlord');
    expect(await autoplay()).toBe('won');
    useBattle.getState().leave();
    expect(useParty.getState().mon).toEqual(mon);
    expect(useParty.getState().potions).toBe(3);
  });

  it('target practice reports damage, never hurts you, and can be left with RUN', async () => {
    const mon = useParty.getState().mon!;
    const stats = vi.fn();
    useBattle.getState().startEncounter({ stage: stage('sproutling', 5, 'trainer'), source: 'world', backdrop: 'training', mode: 'dummy', onFinish: stats });
    let turns = 0;
    const end = await autoplay(() => (++turns > 3 ? { kind: 'run' } : { kind: 'move', index: 0 }));
    expect(end).toBe('fled');
    expect(useBattle.getState().hits.length).toBeGreaterThan(0);
    useBattle.getState().leave();
    expect(useGame.getState().screen).toBe('world');
    expect(useParty.getState().mon!.hp).toBe(mon.hp);
    expect(useParty.getState().mon!.xp).toBe(mon.xp);
    expect(stats).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'fled', hits: 3, itemsUsed: 0, hpRatio: 1 }));
  });
});
