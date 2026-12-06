// Per-frame exploration state shared between scene components and the HUD without React re-renders.

export const player = {
  x: 0,
  z: 0,
  y: 0,
  facing: 0,
  speed: 0, // current horizontal speed (m/s)
  running: false,
};

/** Live NPC transforms (they wander), read by interaction and trainer sight checks. */
export const npcLive = new Map<string, { x: number; z: number; y: number; facing: number; talkingUntil: number; alert: number }>();

/** Held movement keys. */
export const keys = new Set<string>();

/** Camera orbit controlled by mouse drag / wheel / Q-E. */
export const orbit = { yaw: 0, pitch: 0.42, dist: 7.5, dragging: false };

/** What pressing the interact key would do right now (set by the player controller). */
export const interact: { current: (() => void) | null } = { current: null };

/** Bumped whenever the player is teleported so smoothing snaps instead of gliding. */
export const teleport = { n: 0 };
