import { describe, expect, it } from 'vitest';
import { chooseEnemyAction, playerGoesFirst, resolveTurn } from '../engine/turn';
import { createMon, toBattleMon, type BattleMon } from '../engine/stats';

const mk = (id: string, lv: number, moves?: string[]): BattleMon => {
  const m = toBattleMon(createMon(id, lv));
  if (moves) m.moves = moves.map((mid) => ({ id: mid, pp: 10 }));
  return m;
};
const seq = (...vals: number[]) => {
  let i = 0;
  return () => vals[i++ % vals.length];
};

describe('turn order', () => {
  it('faster creature goes first', () => {
    const fast = mk('sparkit', 20, ['tackle']);
    const slow = mk('pebblor', 20, ['tackle']);
    expect(playerGoesFirst(fast, { kind: 'move', index: 0 }, slow, { kind: 'move', index: 0 }, () => 0.5)).toBe(true);
    expect(playerGoesFirst(slow, { kind: 'move', index: 0 }, fast, { kind: 'move', index: 0 }, () => 0.5)).toBe(false);
  });

  it('priority beats speed', () => {
    const slow = mk('pebblor', 20, ['quick-strike']);
    const fast = mk('sparkit', 20, ['tackle']);
    expect(playerGoesFirst(slow, { kind: 'move', index: 0 }, fast, { kind: 'move', index: 0 }, () => 0.5)).toBe(true);
  });

  it('paralysis halves speed', () => {
    const a = mk('sparkit', 20, ['tackle']);
    const b = mk('gnawrat', 20, ['tackle']);
    expect(playerGoesFirst(a, { kind: 'move', index: 0 }, b, { kind: 'move', index: 0 }, () => 0.5)).toBe(true);
    a.status = 'paralyze';
    expect(playerGoesFirst(a, { kind: 'move', index: 0 }, b, { kind: 'move', index: 0 }, () => 0.5)).toBe(false);
  });
});

describe('resolveTurn', () => {
  it('reports immunity text and deals no damage', () => {
    const p = mk('gnawrat', 20, ['tackle']);
    const e = mk('wispook', 20, ['haunting-wail']);
    const r = resolveTurn({ player: p, enemy: e, playerAction: { kind: 'move', index: 0 }, enemyAction: { kind: 'move', index: 0 }, wild: true, rng: () => 0.5 });
    expect(r.enemy.hp).toBe(e.hp);
    expect(r.events.some((ev) => ev.kind === 'log' && ev.text.includes("doesn't affect"))).toBe(true);
  });

  it('applies burn and poison ticks', () => {
    const p = mk('sproutling', 20, ['stare-down']);
    const e = mk('gnawrat', 20, ['snarl']);
    e.status = 'poison';
    p.status = 'burn';
    const r = resolveTurn({ player: p, enemy: e, playerAction: { kind: 'move', index: 0 }, enemyAction: { kind: 'move', index: 0 }, wild: true, rng: () => 0.5 });
    expect(r.enemy.hp).toBe(e.hp - Math.floor(e.stats.hp / 8));
    expect(r.player.hp).toBe(p.hp - Math.floor(p.stats.hp / 16));
  });

  it('fire types cannot be burned; status move fails', () => {
    const p = mk('emberkit', 20, ['tackle']);
    const e = mk('sparkit', 20, ['static-wave']);
    const r = resolveTurn({ player: p, enemy: e, playerAction: { kind: 'move', index: 0 }, enemyAction: { kind: 'move', index: 0 }, wild: true, rng: () => 0.5 });
    expect(r.player.status).toBe('paralyze');
    const p2 = mk('sparkit', 20, ['tackle']);
    const r2 = resolveTurn({ player: p2, enemy: e, playerAction: { kind: 'move', index: 0 }, enemyAction: { kind: 'move', index: 0 }, wild: true, rng: () => 0.5 });
    expect(r2.player.status).toBe(null);
    expect(r2.events.some((ev) => ev.kind === 'log' && ev.text === 'But it failed!')).toBe(true);
  });

  it('a fainted creature does not act', () => {
    const p = mk('wyrmlord', 50, ['wyrm-tempest']);
    const e = mk('gnawrat', 3, ['tackle']);
    const r = resolveTurn({ player: p, enemy: e, playerAction: { kind: 'move', index: 0 }, enemyAction: { kind: 'move', index: 0 }, wild: true, rng: seq(0.5, 0.5, 0.5, 0.01) });
    expect(r.enemy.hp).toBe(0);
    expect(r.player.hp).toBe(p.hp);
    expect(r.events.filter((ev) => ev.kind === 'use')).toHaveLength(1);
  });

  it('enemy AI prefers super-effective moves', () => {
    const e = mk('cindhound', 30, ['tackle', 'blaze-burst']);
    const p = mk('thornback', 30);
    const a = chooseEnemyAction(e, p, () => 0.5);
    expect(a).toEqual({ kind: 'move', index: 1 });
  });
});
