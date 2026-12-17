// Which presents have been opened. Kept apart from the main saves, so ending the season leaves those untouched.
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useParty } from '../store/partyStore';
import { saveKey } from '../store/saveKey';
import { SEASON_ID } from './config';
import { GIFTS } from './index';

interface GiftState {
  opened: string[];
  /** Opens a present. Returns the Super Tonics inside, or 0 if it was already opened. */
  open: (id: string) => number;
  clear: () => void;
}

export const useGifts = create<GiftState>()(
  persist(
    (set, get) => ({
      opened: [],
      open: (id) => {
        const g = GIFTS.find((x) => x.id === id);
        if (!g || get().opened.includes(id)) return 0;
        set({ opened: [...get().opened, id] });
        useParty.getState().addPotions(g.tonics);
        return g.tonics;
      },
      clear: () => set({ opened: [] }),
    }),
    { name: saveKey(`elemon-season-${SEASON_ID}`) },
  ),
);

/** Has the present behind this interactable been opened? */
export const giftOpened = (interactable: string) => interactable.startsWith('gift-') && useGifts.getState().opened.includes(interactable.slice(5));

// a new game starts with every present wrapped again
useParty.subscribe((s, prev) => {
  if (prev.mon && !s.mon) useGifts.getState().clear();
});
