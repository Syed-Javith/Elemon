import { describe, expect, it } from 'vitest';
import { applyModifiers, baseDamage, rollDamage, stageMult } from '../engine/damage';
import { createMon, toBattleMon } from '../engine/stats';
import { getMove } from '../data/moves';
import { typeMultiplier } from '../data/types';

describe('damage formula', () => {
  it('matches hand-computed base damage', () => {
    // floor(2*50/5+2)=22; floor(22*90*120/100)=2376; floor(2376/50)=47; +2 = 49
    expect(baseDamage(50, 90, 120, 100)).toBe(49);
    // L5, P40, A12, D11: floor(4)=4; floor(4*40*12/11)=174; floor(174/50)=3; +2 = 5
    expect(baseDamage(5, 40, 12, 11)).toBe(5);
  });

  it('applies STAB, type, crit, random and burn modifiers', () => {
    const base = 49;
    expect(applyModifiers(base, { stab: true, typeMult: 2, crit: false, random: 1, burnedPhysical: false })).toBe(147);
    expect(applyModifiers(base, { stab: false, typeMult: 1, crit: true, random: 1, burnedPhysical: false })).toBe(73);
    expect(applyModifiers(base, { stab: false, typeMult: 1, crit: false, random: 1, burnedPhysical: true })).toBe(24);
    expect(applyModifiers(base, { stab: false, typeMult: 1, crit: false, random: 0.85, burnedPhysical: false })).toBe(41);
    expect(applyModifiers(base, { stab: true, typeMult: 0, crit: true, random: 1, burnedPhysical: false })).toBe(0);
    expect(applyModifiers(1, { stab: false, typeMult: 0.25, crit: false, random: 0.85, burnedPhysical: false })).toBe(1);
  });

  it('stage multipliers follow the +-6 table', () => {
    expect(stageMult(0)).toBe(1);
    expect(stageMult(2)).toBe(2);
    expect(stageMult(-2)).toBe(0.5);
    expect(stageMult(6)).toBe(4);
    expect(stageMult(-9)).toBe(0.25);
  });
});

describe('dual-type effectiveness', () => {
  it('produces 4x, 0.25x and 0x', () => {
    expect(typeMultiplier('grass', ['water', 'rock'])).toBe(4); // vs Tsunamaw
    expect(typeMultiplier('fire', ['water', 'rock'])).toBe(0.25);
    expect(typeMultiplier('normal', ['ghost', 'poison'])).toBe(0); // vs Wispook
    expect(typeMultiplier('electric', ['rock'])).toBe(0);
    expect(typeMultiplier('rock', ['dragon', 'flying'])).toBe(2);
    expect(typeMultiplier('dragon', ['fire', 'dragon'])).toBe(2);
  });

  it('rollDamage returns 0 on immunity and positive otherwise', () => {
    const a = toBattleMon(createMon('gnawrat', 20));
    const ghost = toBattleMon(createMon('wispook', 20));
    const r = rollDamage(a, ghost, getMove('tackle'), () => 0.5);
    expect(r).toEqual({ damage: 0, typeMult: 0, crit: false });
    const sprout = toBattleMon(createMon('sproutling', 20));
    const tsun = toBattleMon(createMon('tsunamaw', 20));
    const hit = rollDamage(sprout, tsun, getMove('vine-lash'), () => 0.5);
    expect(hit.typeMult).toBe(4);
    expect(hit.damage).toBeGreaterThan(0);
  });
});
