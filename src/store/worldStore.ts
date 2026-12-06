// Persistent world progress: where you are, what you've found, quests, trainers and training records.
import { saveKey } from './saveKey';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { MEADOW } from '../world/meadow';
import { applyQuestEvent, replayHistory, type QuestBook, type QuestDef } from '../world/quests';
import type { AreaId, RegionId, V2 } from '../world/types';

/** Events worth remembering for quests that unlock later (deduplicated). */
const REMEMBER = /^(discover|seen|defeat|talk|enter):/;

interface WorldState {
  region: RegionId;
  area: AreaId;
  pos: V2;
  facing: number;
  discovered: string[];
  talked: string[];
  defeatedTrainers: string[];
  seenSpecies: string[];
  encounters: number;
  quests: QuestBook;
  history: string[];
  challenges: Record<string, { clears: number }>;
  trainingWins: number;
  setPos: (pos: V2, facing: number) => void;
  setArea: (area: AreaId, pos: V2, facing: number) => void;
  /** Fire a quest event; returns quests completed by it. */
  fire: (event: string) => QuestDef[];
  discover: (id: string) => boolean;
  talk: (npc: string) => void;
  defeatTrainer: (npc: string) => void;
  recordEncounter: (species: string) => void;
  clearChallenge: (id: string) => number;
  addTrainingWin: () => void;
  reset: () => void;
}

const initial = () => ({
  region: 'verdant-meadow' as RegionId,
  area: 'meadow' as AreaId,
  pos: [...MEADOW.spawn] as V2,
  facing: MEADOW.spawnFacing,
  discovered: [] as string[],
  talked: [] as string[],
  defeatedTrainers: [] as string[],
  seenSpecies: [] as string[],
  encounters: 0,
  quests: {} as QuestBook,
  history: [] as string[],
  challenges: {} as Record<string, { clears: number }>,
  trainingWins: 0,
});

export const useWorld = create<WorldState>()(
  persist(
    (set, get) => ({
      ...initial(),
      setPos: (pos, facing) => set({ pos, facing }),
      setArea: (area, pos, facing) => set({ area, pos, facing }),
      fire: (event) => {
        const s = get();
        const history = REMEMBER.test(event) && !s.history.includes(event) ? [...s.history, event] : s.history;
        let { book, completed } = applyQuestEvent(s.quests, event);
        if (completed.length) {
          // newly available quests catch up on what already happened
          const r = replayHistory(book, history);
          book = r.book;
          completed = [...completed, ...r.completed.filter((q) => !completed.includes(q))];
        }
        set({ quests: book, history });
        return completed;
      },
      discover: (id) => {
        if (get().discovered.includes(id)) return false;
        set({ discovered: [...get().discovered, id] });
        return true;
      },
      talk: (npc) => {
        if (!get().talked.includes(npc)) set({ talked: [...get().talked, npc] });
      },
      defeatTrainer: (npc) => {
        if (!get().defeatedTrainers.includes(npc)) set({ defeatedTrainers: [...get().defeatedTrainers, npc] });
      },
      recordEncounter: (species) =>
        set({ encounters: get().encounters + 1, seenSpecies: get().seenSpecies.includes(species) ? get().seenSpecies : [...get().seenSpecies, species] }),
      clearChallenge: (id) => {
        const clears = (get().challenges[id]?.clears ?? 0) + 1;
        set({ challenges: { ...get().challenges, [id]: { clears } } });
        return clears;
      },
      addTrainingWin: () => set({ trainingWins: get().trainingWins + 1 }),
      reset: () => set(initial()),
    }),
    { name: saveKey('elemon-world-save'), version: 1 },
  ),
);

/** Share of the region's locations discovered (0..1). */
export function explorationProgress(discovered: string[]) {
  const ids = MEADOW.locations.map((l) => l.id);
  return ids.filter((i) => discovered.includes(i)).length / ids.length;
}
