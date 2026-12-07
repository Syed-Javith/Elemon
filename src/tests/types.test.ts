import { describe, expect, it } from 'vitest';
import { MOVES } from '../data/moves';
import { CHART, singleMultiplier, TYPE_COLORS, TYPE_IDS, typeMultiplier } from '../data/types';
import { moveVfx } from '../scene/vfx/vfxMap';

const NEW = ['ice', 'dark', 'psychic'] as const;

describe('type chart', () => {
  it('has a colour for every type and only known types in the chart', () => {
    for (const t of TYPE_IDS) expect(TYPE_COLORS[t], t).toMatch(/^#[0-9a-f]{6}$/i);
    for (const [a, row] of Object.entries(CHART)) {
      expect(TYPE_IDS).toContain(a);
      for (const [d, m] of Object.entries(row ?? {})) {
        expect(TYPE_IDS).toContain(d);
        expect([0, 0.5, 2]).toContain(m);
      }
    }
  });

  it('gives each new type a strength and a weakness', () => {
    for (const t of NEW) {
      expect(TYPE_IDS.some((d) => singleMultiplier(t, d) === 2), `${t} hits something hard`).toBe(true);
      expect(TYPE_IDS.some((a) => singleMultiplier(a, t) === 2), `${t} has a weakness`).toBe(true);
    }
  });

  it('wires the new types into the existing ones both ways', () => {
    expect(singleMultiplier('fire', 'ice')).toBe(2);
    expect(singleMultiplier('rock', 'ice')).toBe(2);
    expect(singleMultiplier('fighting', 'ice')).toBe(2);
    expect(singleMultiplier('ice', 'dragon')).toBe(2);
    expect(singleMultiplier('ice', 'fire')).toBe(0.5);
    expect(singleMultiplier('dark', 'psychic')).toBe(2);
    expect(singleMultiplier('psychic', 'dark')).toBe(0);
    expect(singleMultiplier('fighting', 'dark')).toBe(2);
    expect(singleMultiplier('ghost', 'psychic')).toBe(2);
    expect(singleMultiplier('psychic', 'fighting')).toBe(2);
    expect(typeMultiplier('ice', ['grass', 'flying'])).toBe(4);
  });
});

describe('moves for every type', () => {
  it('has at least two moves per type (three damaging for the new ones) and a VFX plan for every move', () => {
    for (const t of TYPE_IDS) expect(Object.values(MOVES).filter((m) => m.type === t).length, t).toBeGreaterThanOrEqual(2);
    for (const t of NEW) expect(Object.values(MOVES).filter((m) => m.type === t && m.category !== 'status').length, t).toBeGreaterThanOrEqual(3);
    for (const m of Object.values(MOVES)) {
      const p = moveVfx(m);
      expect(p.kind, m.id).toBeTruthy();
      expect(p.duration, m.id).toBeGreaterThan(0);
      expect(p.impactAt, m.id).toBeGreaterThan(0);
      expect(p.impactAt, m.id).toBeLessThan(1);
    }
  });

  it('uses the new effects for the new types', () => {
    expect(moveVfx(MOVES['shard-volley']).kind).toBe('iceShards');
    expect(moveVfx(MOVES['void-orb']).kind).toBe('voidOrb');
    expect(moveVfx(MOVES['umbral-claw']).kind).toBe('shadowClaw');
    expect(moveVfx(MOVES['psi-lance']).kind).toBe('psyRings');
  });
});
