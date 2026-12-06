import { saveKey } from './saveKey';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { getMove } from '../data/moves';
import { applyNewStats, createMon, levelFromXp, MAX_LEVEL, movesAtLevel, xpForLevel, type Mon } from '../engine/stats';

interface PartyState {
  mon: Mon | null;
  stage: number; // index of the next gauntlet battle (0..10)
  potions: number;
  evoCancelledAt: number; // level at which the player last cancelled an evolution
  wins: number;
  champion: boolean;
  chooseStarter: (speciesId: string) => void;
  setMon: (mon: Mon) => void;
  heal: () => void;
  advance: (reward: number) => void;
  usePotion: () => void;
  addPotions: (n: number) => void;
  setEvoCancelled: (level: number) => void;
  reset: () => void;
  // debug helpers
  debugLevels: (n: number) => void;
  debugStage: (i: number) => void;
}

const initial = { mon: null, stage: 0, potions: 3, evoCancelledAt: 0, wins: 0, champion: false };

export const useParty = create<PartyState>()(
  persist(
    (set, get) => ({
      ...initial,
      chooseStarter: (speciesId) => set({ ...initial, mon: createMon(speciesId, 5) }),
      setMon: (mon) => set({ mon: structuredClone(mon) }),
      heal: () => {
        const mon = get().mon;
        if (!mon) return;
        set({
          mon: {
            ...mon,
            hp: mon.stats.hp,
            status: null,
            moves: mon.moves.map((m) => ({ ...m, pp: getMove(m.id).pp })),
          },
          potions: Math.max(get().potions, 3),
        });
      },
      advance: (reward) => {
        const stage = get().stage + 1;
        set({ stage, potions: get().potions + reward, wins: get().wins + 1, champion: get().champion || stage >= 10 });
      },
      usePotion: () => set({ potions: Math.max(0, get().potions - 1) }),
      addPotions: (n) => set({ potions: Math.min(99, get().potions + n) }),
      setEvoCancelled: (level) => set({ evoCancelledAt: level }),
      reset: () => set({ ...initial }),
      debugLevels: (n) => {
        const mon = get().mon;
        if (!mon) return;
        const m = structuredClone(mon);
        m.level = Math.min(MAX_LEVEL, m.level + n);
        m.xp = Math.max(m.xp, xpForLevel(m.level));
        m.level = levelFromXp(m.xp);
        applyNewStats(m);
        m.hp = m.stats.hp;
        // Teach anything the species would know by now.
        const known = new Set(m.moves.map((x) => x.id));
        for (const id of movesAtLevel(m.speciesId, m.level)) {
          if (known.has(id)) continue;
          if (m.moves.length >= 4) m.moves.shift();
          m.moves.push({ id, pp: getMove(id).pp });
          known.add(id);
        }
        set({ mon: m });
      },
      debugStage: (i) => set({ stage: Math.max(0, Math.min(9, i)) }),
    }),
    { name: saveKey('elemon-arena-3d-save'), version: 1 },
  ),
);
