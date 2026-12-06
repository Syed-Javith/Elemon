import { create } from 'zustand';

export type Shot =
  | 'title'
  | 'starters'
  | 'hub'
  | 'intro'
  | 'wide'
  | 'overShoulder'
  | 'actionPlayer'
  | 'actionEnemy'
  | 'impactPlayer'
  | 'impactEnemy'
  | 'evo'
  | 'champion';

interface CameraState {
  shot: Shot;
  setShot: (s: Shot) => void;
}

export const useCamera = create<CameraState>((set) => ({
  shot: 'title',
  setShot: (shot) => set({ shot }),
}));

/** Per-frame camera feedback kept outside React for performance. */
export const cameraFx = {
  trauma: 0,
  hitStopUntil: 0,
};

export function shake(amount: number) {
  cameraFx.trauma = Math.min(1, cameraFx.trauma + amount);
}

export function hitStop(ms: number) {
  cameraFx.hitStopUntil = performance.now() + ms;
}

/** Game clock that pauses during hit-stop; animations and VFX read from it. */
export const gameClock = { t: 0 };
