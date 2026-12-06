// Description of a code-sculpted species: how to build its mesh and how to dress and animate it.
// Pure data + a builder function, so it is safe in the worker and in tests.
import type { SculptBuilder, V3 } from './sdf';

export type BodyPlan = 'quad' | 'biped' | 'bird' | 'serpent' | 'ghost' | 'golem';

export interface EyeSpec {
  bone: string;
  pos: V3; // model space
  yaw: number; // outward turn of the gaze (radians, + = toward +X)
  pitch: number;
  radius: number;
}

export interface IrisSpec {
  inner: string;
  mid: string;
  outer: string;
  pupil: 'slit' | 'round' | 'glow';
}

export type Accessory =
  | { type: 'flame'; bone: string; pos: V3; scale?: number }
  | { type: 'sparks'; bone: string; pos: V3; radius: number; color: string }
  | { type: 'aura'; bone: string; pos: V3; radius: number; color: string };

export interface MaterialSpec {
  sheen: number;
  sheenColor: string;
  glowColor: string;
  clearcoat?: number;
  /** Translucent fresnel body (ghosts). */
  ghost?: { color: string; opacity: number };
}

export interface SculptSpec {
  id: string;
  plan: BodyPlan;
  cell: number;
  build: (cell: number) => SculptBuilder;
  eyes: EyeSpec[];
  iris: IrisSpec;
  lidColor: string;
  accessories: Accessory[];
  material: MaterialSpec;
  /** Bones every build must contain (checked by tests). */
  requiredBones: string[];
}
