import { create } from 'zustand';
import { setMuted } from '../audio/soundEngine';

export type Screen = 'title' | 'intro' | 'hub' | 'battle' | 'champion' | 'world';

interface GameState {
  screen: Screen;
  muted: boolean;
  debug: boolean;
  healing: number; // timestamp of last Healing Station use (drives the heal VFX)
  starterFocus: number; // highlighted starter on the selection screen (-1 = none)
  setStarterFocus: (i: number) => void;
  setScreen: (s: Screen) => void;
  toggleMute: () => void;
  markHealed: () => void;
}

export const useGame = create<GameState>((set, get) => ({
  screen: 'title',
  muted: false,
  debug: typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug'),
  healing: 0,
  starterFocus: -1,
  setStarterFocus: (starterFocus) => set({ starterFocus }),
  setScreen: (screen) => set({ screen }),
  toggleMute: () => {
    const muted = !get().muted;
    setMuted(muted);
    set({ muted });
  },
  markHealed: () => set({ healing: performance.now() }),
}));
