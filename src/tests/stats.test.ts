import { describe, expect, it } from 'vitest';
import { calcStats, createMon, levelFromXp, movesAtLevel, xpForLevel, xpReward } from '../engine/stats';
import { GAUNTLET } from '../engine/gauntlet';
import { SPECIES } from '../data/species';
import { MOVES } from '../data/moves';

describe('stats & xp', () => {
  it('computes stats from base + level', () => {
    const s = calcStats('emberkit', 50);
    // hp: floor((80+15)*50/100)+50+10 = 47+60 = 107
    expect(s.hp).toBe(107);
    // atk: floor((108+15)*50/100)+5 = 61+5 = 66
    expect(s.atk).toBe(66);
  });

  it('xp curve is n^3 and invertible', () => {
    expect(xpForLevel(16)).toBe(4096);
    expect(levelFromXp(4095)).toBe(15);
    expect(levelFromXp(4096)).toBe(16);
  });

  it('knows at most four moves', () => {
    expect(movesAtLevel('emberkit', 15)).toHaveLength(4);
    expect(createMon('wyrmlord', 39).moves.length).toBeLessThanOrEqual(4);
  });

  it('all learnset moves exist', () => {
    for (const sp of Object.values(SPECIES)) for (const [, id] of sp.learnset) expect(MOVES[id], `${sp.id}:${id}`).toBeDefined();
  });

  it('a full gauntlet run lands the starter around the final evolution level', () => {
    let xp = xpForLevel(5);
    const levelsAfter: number[] = [];
    for (const stage of GAUNTLET) {
      for (const p of stage.party) xp += xpReward(createMon(p.species, p.level), stage.kind !== 'wild');
      levelsAfter.push(levelFromXp(xp));
    }
    // Reach the first evolution around the midpoint and Lv 36 before/at the Champion.
    expect(levelsAfter[4]).toBeGreaterThanOrEqual(16);
    expect(levelsAfter[8]).toBeGreaterThanOrEqual(32);
    expect(levelsAfter[9]).toBeGreaterThanOrEqual(36);
    console.log('Starter level after each stage:', levelsAfter.join(', '));
  });
});
