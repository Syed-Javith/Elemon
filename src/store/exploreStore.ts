// Transient exploration UI state: interaction prompt, dialogue, open panels, toasts and transitions.
import { create } from 'zustand';

export interface DialogueChoice {
  label: string;
  action: string; // see world/actions.ts ('none' closes)
}

export interface Dialogue {
  speaker: string;
  lines: string[];
  choices?: DialogueChoice[];
  /** Run when the last line is dismissed without choices. */
  then?: string;
}

export type Panel = 'map' | 'quests' | 'sim' | 'dummy' | 'challenges' | null;

export interface Toast {
  id: number;
  title: string;
  text?: string;
  kind: 'quest' | 'discover' | 'info' | 'reward';
}

interface ExploreState {
  prompt: { id: string; label: string } | null;
  dialogue: (Dialogue & { index: number }) | null;
  panel: Panel;
  mapFocus: string | null; // region id to highlight when the map opens
  toasts: Toast[];
  /** Full-screen transition overlay. */
  transition: { kind: 'battle' | 'fade'; label?: string; id: number } | null;
  setPrompt: (p: ExploreState['prompt']) => void;
  say: (d: Dialogue) => void;
  advance: () => void;
  closeDialogue: () => void;
  openPanel: (p: Panel, mapFocus?: string | null) => void;
  toast: (t: Omit<Toast, 'id'>) => void;
  dropToast: (id: number) => void;
  setTransition: (t: ExploreState['transition']) => void;
}

let tid = 1;

export const useExplore = create<ExploreState>((set, get) => ({
  prompt: null,
  dialogue: null,
  panel: null,
  mapFocus: null,
  toasts: [],
  transition: null,
  setPrompt: (prompt) => {
    const cur = get().prompt;
    if (cur?.id === prompt?.id && cur?.label === prompt?.label) return;
    set({ prompt });
  },
  say: (d) => set({ dialogue: { ...d, index: 0 }, prompt: null }),
  advance: () => {
    const d = get().dialogue;
    if (!d) return;
    if (d.index < d.lines.length - 1) set({ dialogue: { ...d, index: d.index + 1 } });
  },
  closeDialogue: () => set({ dialogue: null }),
  openPanel: (panel, mapFocus = null) => set({ panel, mapFocus }),
  toast: (t) => {
    const id = tid++;
    set({ toasts: [...get().toasts.slice(-3), { ...t, id }] });
    setTimeout(() => get().dropToast(id), 4200);
  },
  dropToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
  setTransition: (transition) => set({ transition }),
}));

/** True when exploration input (movement/interaction) should be ignored. */
export function exploreBlocked() {
  const s = useExplore.getState();
  return !!s.dialogue || !!s.panel || !!s.transition;
}
