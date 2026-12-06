import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useBattle } from '../store/battleStore';
import { useParty } from '../store/partyStore';
import { useGame } from '../store/gameStore';
import { createMon } from '../engine/stats';
import { getMove } from '../data/moves';
import { getSpecies } from '../data/species';
import { typeMultiplier } from '../data/types';

/** Drives the battle state machine like a player would, with fake timers. */
export const trace: string[] = [];
async function autoplay(maxTicks = 4000) {
  trace.length = 0;
  for (let i = 0; i < maxTicks; i++) {
    await vi.advanceTimersByTimeAsync(250);
    const s = useBattle.getState();
    if (trace[trace.length - 1] !== s.message) trace.push(`${s.phase}: ${s.message} [P ${s.player?.hp} E ${s.enemy?.hp}]`);
    if (useGame.getState().screen === 'champion') return 'champion';
    switch (s.phase) {
      case 'select': {
        const p = s.player!;
        if (p.hp / p.stats.hp < 0.35 && useParty.getState().potions > 0) {
          s.choose({ kind: 'item', item: 'potion' });
          break;
        }
        let best = 0;
        let bestPow = -1;
        p.moves.forEach((m, idx) => {
          const mv = getMove(m.id);
          const pow = mv.power * typeMultiplier(mv.type, getSpecies(s.enemy!.speciesId).types);
          if (m.pp > 0 && pow > bestPow) {
            bestPow = pow;
            best = idx;
          }
        });
        s.choose({ kind: 'move', index: best });
        break;
      }
      case 'learn':
        s.answerLearn(0);
        break;
      case 'evolve':
        if (s.statGrowth) s.closeStatGrowth();
        else s.evoFinished(false);
        break;
      case 'won':
      case 'lost':
      case 'idle':
        return s.phase;
    }
    if (useGame.getState().screen === 'champion') return 'champion';
  }
  return 'timeout';
}

describe('battle flow (integration)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockImplementation(() => 0.5);
  });
  afterEach(() => {
    useBattle.getState().leave();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('wins, gains XP, evolves at Lv 16 and learns the evolution move', async () => {
    useParty.getState().chooseStarter('emberkit');
    useParty.getState().debugLevels(11);
    const before = useParty.getState().mon!;
    expect(before.level).toBe(16);
    useBattle.getState().startBattle(0);
    const end = await autoplay();
    expect(end).toBe('won');
    const mon = useParty.getState().mon!;
    expect(mon.speciesId).toBe('blazefang');
    expect(mon.moves.map((m) => m.id)).toContain('rend');
    expect(mon.stats.spa).toBeGreaterThan(before.stats.spa);
    expect(mon.xp).toBeGreaterThan(before.xp);
    expect(useParty.getState().stage).toBe(1);
  });

  it('cancelling an evolution keeps the old form', async () => {
    useParty.getState().chooseStarter('drizzlet');
    useParty.getState().debugLevels(11);
    useBattle.getState().startBattle(0);
    for (let i = 0; i < 4000; i++) {
      await vi.advanceTimersByTimeAsync(250);
      const s = useBattle.getState();
      if (s.phase === 'select') s.choose({ kind: 'move', index: s.player!.moves.findIndex((m) => getMove(m.id).power > 0) });
      if (s.phase === 'evolve') s.evoFinished(true);
      if (s.phase === 'won') break;
    }
    expect(useBattle.getState().phase).toBe('won');
    expect(useParty.getState().mon!.speciesId).toBe('drizzlet');
    expect(useParty.getState().evoCancelledAt).toBe(16);
  });

  it('beats the Champion and reaches the Champion screen', async () => {
    useParty.getState().chooseStarter('emberkit');
    useParty.setState({ mon: createMon('infernox', 50), stage: 9, potions: 5 });
    useBattle.getState().startBattle(9);
    const end = await autoplay();
    if (end !== 'champion') console.log(trace.join(String.fromCharCode(10)));
    expect(end).toBe('champion');
    expect(useParty.getState().champion).toBe(true);
    expect(useParty.getState().stage).toBe(10);
  });

  it('losing sends you back healed', async () => {
    useParty.getState().chooseStarter('emberkit');
    useBattle.getState().startBattle(9);
    const end = await autoplay();
    expect(end).toBe('lost');
    const mon = useParty.getState().mon!;
    expect(mon.hp).toBe(mon.stats.hp);
    expect(useParty.getState().stage).toBe(0);
  });
});
