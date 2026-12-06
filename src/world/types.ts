// World configuration types. Pure data: no React, no Three.js, so it is testable and kept apart from rendering.

export type V2 = [number, number]; // x, z on the ground plane

export type RegionId =
  | 'verdant-meadow'
  | 'ember-highlands'
  | 'frostfall-mountains'
  | 'thunderstorm-coast'
  | 'ancient-wildwood'
  | 'crystal-caverns'
  | 'shadowlands'
  | 'celestial-summit';

/** Separate loaded spaces: the outdoor region and building interiors. */
export type AreaId = 'meadow' | 'training';

export interface UnlockRequirement {
  /** Shown on the world map. */
  text: string;
  minLevel?: number;
  trainers?: string[]; // trainer NPC ids that must be defeated
  quests?: string[];
  region?: RegionId; // a region that must be completed / visited first
}

export interface RegionDef {
  id: RegionId;
  name: string;
  tagline: string;
  description: string;
  /** Position on the world map, 0..100. */
  map: V2;
  color: string;
  icon: string;
  playable: boolean;
  unlock: UnlockRequirement | null; // null = available from the start
  features: string[];
  creatures: string[]; // species hinted at on the map
}

export type LocationKind = 'village' | 'training' | 'habitat' | 'landmark' | 'hidden' | 'cave' | 'exit' | 'trainer' | 'arena';

export interface LocationDef {
  id: string;
  name: string;
  kind: LocationKind;
  pos: V2;
  radius: number; // entering this radius discovers it
  hidden?: boolean; // not shown on the map until discovered
  blurb: string;
  /** Interior to travel to (e.g. Training Center). */
  fastTravel?: boolean;
}

export interface SpawnEntry {
  species: string;
  minLevel: number;
  maxLevel: number;
  weight: number;
}

export type HabitatKind = 'grass' | 'forest' | 'river' | 'rocky' | 'cave';

export interface HabitatDef {
  id: string;
  name: string;
  kind: HabitatKind;
  center: V2;
  radius: number;
  /** Simultaneous wild creatures visible in this habitat. */
  maxActive: number;
  table: SpawnEntry[];
}

export type NpcRole = 'resident' | 'researcher' | 'trainer' | 'staff' | 'guide' | 'gatekeeper';
export type NpcBehaviour =
  | { kind: 'idle'; face?: number }
  | { kind: 'wander'; radius: number; speed?: number }
  | { kind: 'patrol'; points: V2[]; speed?: number }
  | { kind: 'sit'; face?: number };

export interface NpcLook {
  skin: string;
  shirt: string;
  pants: string;
  hair: string;
  hat?: { color: string; kind: 'cap' | 'wide' | 'beanie' | 'hood' };
  coat?: string; // lab coat / uniform overlay
  scale?: number;
  bag?: string;
}

export interface TrainerTeam {
  party: { species: string; level: number }[];
  reward: number; // Super Tonics
  /** Starts a battle when the player walks into view (if not yet beaten). */
  sight?: number;
  intro: string;
  outro: string;
}

export interface NpcDef {
  id: string;
  name: string;
  role: NpcRole;
  area: AreaId;
  pos: V2;
  look: NpcLook;
  behaviour: NpcBehaviour;
  /** Dialogue script id (see world/dialogue.ts). */
  script: string;
  team?: TrainerTeam;
}

export type BuildingKind = 'house' | 'lab' | 'training' | 'shop' | 'barn';

export interface BuildingDef {
  id: string;
  kind: BuildingKind;
  pos: V2;
  size: [number, number, number]; // width (x), wall height, depth (z)
  rot: number;
  wall: string;
  roof: string;
  /** Door in local space (on the +z face); interacting enters `enter`. */
  enter?: AreaId;
  sign?: string;
}

export interface PropDef {
  kind: 'well' | 'lamp' | 'sign' | 'fence' | 'bench' | 'crate' | 'arch' | 'ruin' | 'log' | 'cave' | 'gate' | 'bridge' | 'flowerbed' | 'statue';
  pos: V2;
  rot?: number;
  len?: number;
  text?: string;
}

/** Things the player can press the interact key on that aren't NPCs. */
export interface InteractableDef {
  id: string;
  area: AreaId;
  pos: V2;
  radius: number;
  label: string; // "Read sign", "Enter Training Center"
  action: string; // see world/actions.ts
}

export interface RegionLayout {
  region: RegionId;
  size: number; // half-extent of the walkable square
  spawn: V2;
  spawnFacing: number;
  paths: { points: V2[]; width: number }[];
  river: { points: V2[]; width: number };
  bridges: { pos: V2; rot: number; length: number }[];
  ponds: { center: V2; radius: number }[];
  /** Flattened, tree-free circles (village, clearings). */
  clearings: { center: V2; radius: number; height?: number }[];
  hills: { center: V2; radius: number; height: number }[];
  forest: { center: V2; radius: number }[];
  locations: LocationDef[];
  habitats: HabitatDef[];
  npcs: NpcDef[];
  buildings: BuildingDef[];
  props: PropDef[];
  interactables: InteractableDef[];
}
