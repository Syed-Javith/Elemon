import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMon } from '../engine/stats';
import { GIFTS, greetingYear, resolveSeason, season, seasonalLayout, SNOWMEN, TREE_POS } from '../season';
import { useGifts } from '../season/gifts';
import { useParty } from '../store/partyStore';
import { LAYOUTS } from '../world/areas';
import { MEADOW } from '../world/meadow';
import { scatterFor } from '../world/scatter';
import { groundFor } from '../world/terrain';

describe('season switch', () => {
  it('is off in tests, and off means the very same layout', () => {
    expect(season).toBeNull();
    expect(seasonalLayout(MEADOW, null)).toBe(MEADOW);
    expect(LAYOUTS[0]).toBe(MEADOW);
  });

  it('is Christmas to 26 December and New Year from the 27th until switched off', () => {
    const at = (m: number, d: number, y = 2026) => resolveSeason('christmas', '', new Date(y, m - 1, d, 12));
    expect(at(12, 18)).toBe('christmas');
    expect(at(12, 26)).toBe('christmas');
    expect(at(12, 27)).toBe('newyear');
    expect(at(1, 2, 2027)).toBe('newyear');
    expect(resolveSeason('off', '', new Date(2026, 11, 25))).toBeNull();
    expect(greetingYear(new Date(2026, 11, 27))).toBe(2027);
    expect(greetingYear(new Date(2027, 0, 1))).toBe(2027);
  });

  it('can be overridden from the address bar', () => {
    const d = new Date(2026, 11, 25);
    expect(resolveSeason('christmas', '?season=off', d)).toBeNull();
    expect(resolveSeason('off', '?season=newyear&save=x', d)).toBe('newyear');
  });
});

describe('winter layout', () => {
  const before = JSON.stringify(MEADOW);
  const W = seasonalLayout(MEADOW, 'christmas');

  it('leaves the base meadow and everything that affects play untouched', () => {
    expect(JSON.stringify(MEADOW)).toBe(before);
    expect(W.habitats).toBe(MEADOW.habitats);
    expect(W.biome.backdrop).toBe(MEADOW.biome.backdrop);
    expect(scatterFor(W)).toEqual(scatterFor(MEADOW));
    expect(W.npcs.map(({ look: _, ...n }) => n)).toEqual(MEADOW.npcs.map(({ look: _, ...n }) => n));
  });

  it('keeps every decoration clear of paths, doors, people and the spawn point', async () => {
    vi.resetModules();
    vi.doMock('../season', async (orig) => {
      const m = await orig<typeof import('../season')>();
      return { ...m, seasonalLayout: (l: typeof MEADOW) => m.seasonalLayout(l, 'christmas') };
    });
    const { collisionFor } = await import('../world/collision');
    const col = collisionFor('meadow');
    vi.doUnmock('../season');
    const G = groundFor(MEADOW);
    const solid = [{ pos: TREE_POS, r: 1.5 }, ...SNOWMEN.map((s) => ({ pos: s.pos, r: 0.6 * s.s })), ...GIFTS.map((g) => ({ pos: g.pos, r: 0.4 }))];
    for (const s of solid) {
      expect(col.blocked(...s.pos, 0.1), 'solid').toBe(true);
      expect(G.path(...s.pos), String(s.pos)).toBeGreaterThan(s.r);
      for (const n of MEADOW.npcs.filter((x) => x.area === 'meadow')) expect(Math.hypot(n.pos[0] - s.pos[0], n.pos[1] - s.pos[1])).toBeGreaterThan(s.r + 1);
      for (const i of MEADOW.interactables.filter((x) => x.area === 'meadow')) expect(Math.hypot(i.pos[0] - s.pos[0], i.pos[1] - s.pos[1])).toBeGreaterThan(s.r + 1);
    }
    expect(col.blocked(...MEADOW.spawn, 0.38)).toBe(false);
    for (const n of MEADOW.npcs.filter((x) => x.area === 'meadow')) expect(col.blocked(...n.pos, 0.05), n.id).toBe(false);

    // flood fill from the spawn point: every present has standing room within reach
    const seen = new Set(['0,0']), queue: [number, number][] = [[0, 0]];
    const step = 0.8;
    while (queue.length) {
      const [i, j] = queue.pop()!;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = `${i + a},${j + b}`;
        if (seen.has(k) || col.blocked(MEADOW.spawn[0] + (i + a) * step, MEADOW.spawn[1] + (j + b) * step, 0.38)) continue;
        seen.add(k);
        queue.push([i + a, j + b]);
      }
    }
    const cells = [...seen].map((k) => k.split(',').map(Number));
    for (const g of GIFTS)
      expect(cells.some(([i, j]) => Math.hypot(MEADOW.spawn[0] + i * step - g.pos[0], MEADOW.spawn[1] + j * step - g.pos[1]) < 1.8), g.id).toBe(true);
  });
});

describe('presents', () => {
  beforeEach(() => {
    useGifts.getState().clear();
    useParty.setState({ mon: createMon('emberkit', 5), potions: 3 });
  });

  it('pay out once', () => {
    expect(useGifts.getState().open('tree')).toBe(1);
    expect(useGifts.getState().open('tree')).toBe(0);
    expect(useGifts.getState().open('hill')).toBe(3);
    expect(useGifts.getState().open('nope')).toBe(0);
    expect(useParty.getState().potions).toBe(7);
  });

  it('are wrapped again in a new game', () => {
    useGifts.getState().open('tree');
    useParty.getState().reset();
    expect(useGifts.getState().opened).toEqual([]);
  });
});
