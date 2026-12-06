// Exploration quests. Objectives listen for world events ("talk:prof-hazel", "discover:mossy-grotto",
// "encounter", "defeat:tamer-rowan", "train", "seen:<species>"). Progress handling is pure.
import { MEADOW } from './meadow';

export interface QuestObjective {
  id: string;
  text: string;
  /** Event that advances it. A trailing `*` matches any suffix ("discover:*"). */
  event: string;
  count?: number;
  /** Count distinct event suffixes instead of every event (e.g. distinct species). */
  distinct?: boolean;
}

export interface QuestDef {
  id: string;
  title: string;
  desc: string;
  giver: string;
  requires?: string[];
  objectives: QuestObjective[];
  reward: { tonics: number; text: string };
}

const discoverable = MEADOW.locations.length;

export const QUESTS: QuestDef[] = [
  {
    id: 'first-steps', title: 'A New Journey', giver: 'Brookhollow', desc: 'Professor Hazel wants to meet you at her lab on the west side of the village.',
    objectives: [{ id: 'talk', text: 'Talk to Professor Hazel', event: 'talk:prof-hazel' }],
    reward: { tonics: 1, text: '1 Super Tonic' },
  },
  {
    id: 'training-day', title: 'Training Day', giver: 'Professor Hazel', requires: ['first-steps'], desc: 'Visit the Training Center east of the square and try one of its activities.',
    objectives: [
      { id: 'visit', text: 'Enter the Training Center', event: 'enter:training' },
      { id: 'train', text: 'Complete a training activity', event: 'train' },
    ],
    reward: { tonics: 2, text: '2 Super Tonics' },
  },
  {
    id: 'first-contact', title: 'First Contact', giver: 'Professor Hazel', requires: ['first-steps'], desc: 'Approach a wild creature in the tall grass of Sunny Meadow, south-east of the village.',
    objectives: [{ id: 'enc', text: 'Encounter a wild creature', event: 'encounter' }],
    reward: { tonics: 1, text: '1 Super Tonic' },
  },
  {
    id: 'into-the-woods', title: 'Into the Woods', giver: 'Professor Hazel', requires: ['first-steps'], desc: 'Follow the forest trail north to Whispering Clearing.',
    objectives: [{ id: 'clearing', text: 'Discover Whispering Clearing', event: 'discover:whispering-clearing' }],
    reward: { tonics: 1, text: '1 Super Tonic' },
  },
  {
    id: 'local-rival', title: 'Local Rival', giver: 'Professor Hazel', requires: ['first-steps'], desc: 'Tamer Rowan is waiting near Sunny Meadow. Challenge them!',
    objectives: [{ id: 'rowan', text: 'Defeat Tamer Rowan', event: 'defeat:tamer-rowan' }],
    reward: { tonics: 2, text: '2 Super Tonics' },
  },
  {
    id: 'hidden-depths', title: 'Hidden Depths', giver: 'Granny Fern', requires: ['first-steps'], desc: 'Granny Fern speaks of a cave hidden behind the cliffs in the far north-west of the woods.',
    objectives: [{ id: 'grotto', text: 'Find the hidden cave', event: 'discover:mossy-grotto' }],
    reward: { tonics: 2, text: '2 Super Tonics' },
  },
  {
    id: 'field-research', title: 'Field Research', giver: 'Professor Hazel', requires: ['first-steps'], desc: 'Encounter four different species in the wild for the Professor\'s notes.',
    objectives: [{ id: 'species', text: 'Encounter different species', event: 'seen:*', count: 4, distinct: true }],
    reward: { tonics: 2, text: '2 Super Tonics' },
  },
  {
    id: 'meadow-explorer', title: 'Meadow Explorer', giver: 'Ranger Wren', requires: ['first-steps'], desc: 'Discover every location in Verdant Meadow, including the hidden ones.',
    objectives: [{ id: 'all', text: 'Discover locations', event: 'discover:*', count: discoverable, distinct: true }],
    reward: { tonics: 3, text: '3 Super Tonics' },
  },
];

export interface QuestProgress {
  counts: Record<string, number>;
  seen: Record<string, string[]>; // distinct suffixes per objective
  done: boolean;
}
export type QuestBook = Record<string, QuestProgress>;

const matches = (pattern: string, event: string) => (pattern.endsWith('*') ? event.startsWith(pattern.slice(0, -1)) : pattern === event);

export function questAvailable(q: QuestDef, book: QuestBook) {
  return (q.requires ?? []).every((r) => book[r]?.done);
}

export function objectiveCount(q: QuestDef, o: QuestObjective, book: QuestBook) {
  return Math.min(o.count ?? 1, book[q.id]?.counts[o.id] ?? 0);
}

/**
 * Apply an event to the quest book. Returns a new book and the quests completed by this event.
 * Quests that aren't available yet don't progress (except that their prerequisites may complete now).
 */
export function applyQuestEvent(book: QuestBook, event: string, defs: QuestDef[] = QUESTS): { book: QuestBook; completed: QuestDef[] } {
  const next: QuestBook = structuredClone(book);
  const completed: QuestDef[] = [];
  for (const q of defs) {
    if (!questAvailable(q, next) || next[q.id]?.done) continue;
    const prog: QuestProgress = next[q.id] ?? { counts: {}, seen: {}, done: false };
    let changed = false;
    for (const o of q.objectives) {
      if (!matches(o.event, event)) continue;
      const max = o.count ?? 1;
      const cur = prog.counts[o.id] ?? 0;
      if (cur >= max) continue;
      if (o.distinct) {
        const suffix = event.slice(o.event.length - 1);
        const seen = prog.seen[o.id] ?? [];
        if (seen.includes(suffix)) continue;
        prog.seen[o.id] = [...seen, suffix];
      }
      prog.counts[o.id] = cur + 1;
      changed = true;
    }
    if (!changed) continue;
    prog.done = q.objectives.every((o) => (prog.counts[o.id] ?? 0) >= (o.count ?? 1));
    next[q.id] = prog;
    if (prog.done) completed.push(q);
  }
  return { book: next, completed };
}

/** Re-applies remembered events so quests that just became available catch up (e.g. places found earlier). */
export function replayHistory(book: QuestBook, history: string[], defs: QuestDef[] = QUESTS): { book: QuestBook; completed: QuestDef[] } {
  let cur = book;
  const completed: QuestDef[] = [];
  for (let pass = 0; pass < 4; pass++) {
    let any = false;
    for (const e of history) {
      const r = applyQuestEvent(cur, e, defs);
      cur = r.book;
      if (r.completed.length) {
        completed.push(...r.completed);
        any = true;
      }
    }
    if (!any) break;
  }
  return { book: cur, completed };
}
