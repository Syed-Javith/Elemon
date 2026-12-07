import { create } from 'zustand';
import type { Side } from '../engine/turn';
import { gameClock } from './cameraStore';

export type VfxKind =
  | 'fireball'
  | 'waterBeam'
  | 'leafStorm'
  | 'lightning'
  | 'shadowOrb'
  | 'sludge'
  | 'dragonSwirl'
  | 'windRings'
  | 'energyBall'
  | 'rockFall'
  | 'impact'
  | 'buff'
  | 'debuff'
  | 'statusCloud'
  | 'heal'
  | 'iceShards'
  | 'voidOrb'
  | 'shadowClaw'
  | 'psyRings';

export interface VfxRequest {
  id: number;
  kind: VfxKind;
  from: Side;
  to: Side;
  color: string;
  start: number; // gameClock time
  duration: number;
}

export type AnimName = 'idle' | 'enter' | 'attack' | 'special' | 'hit' | 'dodge' | 'faint' | 'buff';

interface FxState {
  vfx: VfxRequest[];
  anims: Record<Side, { name: AnimName; t: number }>;
  spawn: (kind: VfxKind, from: Side, to: Side, color: string, duration: number) => void;
  remove: (id: number) => void;
  anim: (side: Side, name: AnimName) => void;
  clear: () => void;
}

let nextId = 1;

export const useFx = create<FxState>((set) => ({
  vfx: [],
  anims: { player: { name: 'idle', t: 0 }, enemy: { name: 'idle', t: 0 } },
  spawn: (kind, from, to, color, duration) =>
    set((s) => ({ vfx: [...s.vfx, { id: nextId++, kind, from, to, color, start: gameClock.t, duration }] })),
  remove: (id) => set((s) => ({ vfx: s.vfx.filter((v) => v.id !== id) })),
  anim: (side, name) => set((s) => ({ anims: { ...s.anims, [side]: { name, t: gameClock.t } } })),
  clear: () => set({ vfx: [], anims: { player: { name: 'idle', t: 0 }, enemy: { name: 'idle', t: 0 } } }),
}));

/** Evolution cutscene state, mutated by a gsap timeline and read every frame. */
export const evoState = {
  active: false,
  glow: 0, // 0..1 white silhouette
  swirl: 0, // 0..1 particle helix intensity
  pulse: 0, // 0..1 progress of the old/new flicker phase
  showNew: false,
  shock: -1, // -1 inactive, 0..1 shockwave progress
  bloom: 0,
};
