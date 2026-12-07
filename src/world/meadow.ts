// Verdant Meadow: layout, locations, habitats (spawn tables), NPCs, buildings and props.
// Coordinates are metres on the ground plane: +x east, -z north. Brookhollow Village sits near the centre-south.
import { MEADOW_BIOME } from './biomes';
import type { InteriorDef, RegionLayout } from './types';

const VILLAGER = { skin: '#f1c7a1', pants: '#4a5468' };

export const MEADOW: RegionLayout = {
  region: 'verdant-meadow',
  area: 'meadow',
  name: 'Verdant Meadow',
  icon: '🌿',
  biome: MEADOW_BIOME,
  settlement: [0, 22],
  // the arena gate leads out of the region: block the road south of it
  blockers: [{ pos: [0, 49], half: [6, 0.5], rot: 0 }],
  arrivals: {
    default: { pos: [0, 17], facing: Math.PI },
    'ember-highlands': { pos: [84, -25], facing: -Math.PI / 2 - 0.3 },
    'thunderstorm-coast': { pos: [-60, 16], facing: Math.PI / 2 },
    'ancient-wildwood': { pos: [-66, -58], facing: Math.PI / 2 },
  },
  size: 94,
  spawn: [0, 17],
  spawnFacing: Math.PI,

  paths: [
    { points: [[0, 47], [0, 30], [0, 12], [0, 4]], width: 3.6 }, // village main street
    { points: [[0, 4], [-6, -20], [-18, -40], [-30, -55], [-50, -62], [-68, -61]], width: 2.6 }, // forest trail → grotto
    { points: [[0, 4], [14, -4], [30, -10], [52, -16], [72, -22], [90, -28]], width: 3 }, // east road → Highland Pass
    { points: [[-4, 18], [-26, 15], [-46, 14], [-60, 16]], width: 2.4 }, // west trail → Pebble Ridge
    { points: [[4, 32], [20, 38], [30, 42]], width: 2.4 }, // lane → Sunny Meadow
    { points: [[60, -18], [64, -40], [71, -66]], width: 2.2 }, // shrine trail
    { points: [[30, 42], [34, 62]], width: 2 }, // Sunflower Hill
    { points: [[0, 6], [11, 6]], width: 2.6 }, // Training Center walk
    { points: [[0, 10], [-11, 10]], width: 2.2 }, // lab walk
  ],
  river: { points: [[36, -100], [42, -62], [50, -34], [52, -14], [47, 10], [54, 40], [68, 72], [74, 100]], width: 7 },
  bridges: [{ pos: [51.8, -16.2], rot: Math.atan2(72 - 30, -22 - -10), length: 13 }],
  ponds: [{ center: [-26, -23], radius: 5.5 }],
  clearings: [
    { center: [0, 22], radius: 27 },
    { center: [0, 0], radius: 5 },
    { center: [-30, -55], radius: 10 },
    { center: [72, -70], radius: 6 },
    { center: [-70, -61], radius: 5 },
    { center: [0, 64], radius: 13 },
  ],
  hills: [
    { center: [-66, 14], radius: 20, height: 4.5 },
    { center: [34, 64], radius: 12, height: 3.5 },
    { center: [76, -74], radius: 14, height: 3 },
    { center: [-80, -72], radius: 16, height: 7.5 },
    { center: [-40, 70], radius: 18, height: 2.5 },
  ],
  forest: [
    { center: [-36, -44], radius: 30 },
    { center: [-62, -40], radius: 22 },
    { center: [-10, -62], radius: 22 },
    { center: [-66, -78], radius: 15 },
    { center: [82, -52], radius: 18 },
    { center: [-82, 42], radius: 14 },
    { center: [20, -40], radius: 12 },
  ],

  locations: [
    { id: 'brookhollow', name: 'Brookhollow Village', kind: 'village', pos: [0, 22], radius: 20, blurb: 'A quiet village of creature lovers.', fastTravel: true },
    { id: 'training-center', name: 'Training Center', kind: 'training', pos: [11, 6], radius: 4, blurb: 'Trainers, simulations, target practice and challenges.', fastTravel: true },
    { id: 'hazel-lab', name: "Professor Hazel's Lab", kind: 'landmark', pos: [-11, 10], radius: 4, blurb: 'Home of the region\'s creature researcher.' },
    { id: 'arena-gate', name: 'Arena Gate', kind: 'arena', pos: [0, 46], radius: 5, blurb: 'The road to the 10-battle Arena Gauntlet.', fastTravel: true },
    { id: 'trailhead', name: 'Meadow Trailhead', kind: 'landmark', pos: [0, 0], radius: 5, blurb: 'Ranger Wren watches over the trails.' },
    { id: 'sunny-meadow', name: 'Sunny Meadow', kind: 'habitat', pos: [30, 40], radius: 12, blurb: 'Tall grass full of Gnawrats and Featherpips.' },
    { id: 'breezy-field', name: 'Breezy Field', kind: 'habitat', pos: [-36, 40], radius: 10, blurb: 'Wind-swept grass. Static crackles here sometimes.' },
    { id: 'whispering-clearing', name: 'Whispering Clearing', kind: 'habitat', pos: [-30, -55], radius: 10, blurb: 'A sunlit clearing deep in the Whispering Woods.' },
    { id: 'silverbrook-bank', name: 'Silverbrook Bank', kind: 'habitat', pos: [40, 10], radius: 8, blurb: 'Creatures come to drink at the river.' },
    { id: 'pebble-ridge', name: 'Pebble Ridge', kind: 'habitat', pos: [-64, 14], radius: 12, blurb: 'Rocky hills where Pebblors roll about.' },
    { id: 'mirror-pond', name: 'Mirror Pond', kind: 'landmark', pos: [-26, -23], radius: 7, blurb: 'A still forest pond.' },
    { id: 'sunflower-hill', name: 'Sunflower Hill', kind: 'landmark', pos: [34, 64], radius: 8, blurb: 'The best view in the meadow.' },
    { id: 'mossy-grotto', name: 'Mossy Grotto', kind: 'cave', pos: [-71, -63], radius: 7, hidden: true, blurb: 'A hidden cave behind the cliffs. Rare creatures lurk inside.' },
    { id: 'old-shrine', name: 'Old Shrine', kind: 'hidden', pos: [72, -70], radius: 7, hidden: true, blurb: 'Weathered stones from an ancient age.' },
    { id: 'fallen-giant', name: 'Fallen Giant', kind: 'hidden', pos: [-6, -72], radius: 6, hidden: true, blurb: 'An enormous fallen tree, hollow inside.' },
    { id: 'highland-pass', name: 'Highland Pass', kind: 'exit', pos: [89, -28], radius: 6, blurb: 'The road east to Ember Highlands.' },
  ],

  habitats: [
    {
      id: 'sunny-meadow', name: 'Sunny Meadow', kind: 'grass', center: [30, 40], radius: 11, maxActive: 3,
      table: [
        { species: 'gnawrat', minLevel: 3, maxLevel: 5, weight: 55 },
        { species: 'featherpip', minLevel: 3, maxLevel: 5, weight: 38 },
        { species: 'sproutling', minLevel: 5, maxLevel: 6, weight: 7 },
      ],
    },
    {
      id: 'breezy-field', name: 'Breezy Field', kind: 'grass', center: [-36, 40], radius: 9, maxActive: 2,
      table: [
        { species: 'featherpip', minLevel: 4, maxLevel: 6, weight: 50 },
        { species: 'gnawrat', minLevel: 4, maxLevel: 6, weight: 40 },
        { species: 'sparkit', minLevel: 6, maxLevel: 7, weight: 10 },
      ],
    },
    {
      id: 'whispering-clearing', name: 'Whispering Clearing', kind: 'forest', center: [-30, -55], radius: 9, maxActive: 2,
      table: [
        { species: 'gnawrat', minLevel: 5, maxLevel: 7, weight: 40 },
        { species: 'featherpip', minLevel: 5, maxLevel: 7, weight: 32 },
        { species: 'sproutling', minLevel: 6, maxLevel: 7, weight: 20 },
        { species: 'wispook', minLevel: 8, maxLevel: 9, weight: 8 },
      ],
    },
    {
      id: 'silverbrook-bank', name: 'Silverbrook Bank', kind: 'river', center: [40, 10], radius: 7, maxActive: 2,
      table: [
        { species: 'gnawrat', minLevel: 4, maxLevel: 6, weight: 45 },
        { species: 'sparkit', minLevel: 5, maxLevel: 7, weight: 30 },
        { species: 'drizzlet', minLevel: 6, maxLevel: 7, weight: 25 },
      ],
    },
    {
      id: 'pebble-ridge', name: 'Pebble Ridge', kind: 'rocky', center: [-64, 14], radius: 11, maxActive: 2,
      table: [
        { species: 'pebblor', minLevel: 6, maxLevel: 8, weight: 60 },
        { species: 'gnawrat', minLevel: 5, maxLevel: 7, weight: 28 },
        { species: 'emberkit', minLevel: 7, maxLevel: 8, weight: 12 },
      ],
    },
    {
      id: 'mossy-grotto', name: 'Mossy Grotto', kind: 'cave', center: [-70, -60], radius: 6, maxActive: 2,
      table: [
        { species: 'pebblor', minLevel: 8, maxLevel: 10, weight: 50 },
        { species: 'wispook', minLevel: 9, maxLevel: 10, weight: 42 },
        { species: 'cindhound', minLevel: 11, maxLevel: 12, weight: 8 },
      ],
    },
  ],

  npcs: [
    {
      id: 'prof-hazel', name: 'Professor Hazel', role: 'researcher', area: 'meadow', pos: [-8.6, 11.8],
      look: { ...VILLAGER, skin: '#e8b892', shirt: '#6a8fb8', hair: '#7a4a2a', coat: '#f4f4f0', bag: '#8a6a3a' },
      behaviour: { kind: 'idle', face: Math.PI / 2 }, script: 'hazel',
    },
    {
      id: 'elder-fern', name: 'Granny Fern', role: 'resident', area: 'meadow', pos: [3.2, 26.2],
      look: { ...VILLAGER, shirt: '#9a6ab8', hair: '#e8e8e8', pants: '#5a3a6a', hat: { color: '#d8b46a', kind: 'wide' }, scale: 0.92 },
      behaviour: { kind: 'sit', face: -Math.PI / 2 }, script: 'fern',
    },
    {
      id: 'kid-pip', name: 'Pip', role: 'resident', area: 'meadow', pos: [-4, 31],
      look: { ...VILLAGER, skin: '#c98e62', shirt: '#ff8a3a', hair: '#2a1a0e', hat: { color: '#3a8fe8', kind: 'cap' }, scale: 0.72 },
      behaviour: { kind: 'wander', radius: 7, speed: 2.2 }, script: 'pip',
    },
    {
      id: 'farmer-odo', name: 'Farmer Odo', role: 'resident', area: 'meadow', pos: [-24, 30],
      look: { ...VILLAGER, skin: '#d8a27a', shirt: '#c8a050', pants: '#3a5a8a', hair: '#5a3a1a', hat: { color: '#e8d08a', kind: 'wide' } },
      behaviour: { kind: 'patrol', points: [[-22, 29], [-29, 36], [-40, 34], [-30, 27]], speed: 1.3 }, script: 'odo',
    },
    {
      id: 'ranger-wren', name: 'Ranger Wren', role: 'guide', area: 'meadow', pos: [2.8, 1.4],
      look: { ...VILLAGER, skin: '#b87a52', shirt: '#4a7a3a', pants: '#5a4a32', hair: '#1a1a1a', hat: { color: '#6a8a3a', kind: 'wide' }, bag: '#6a4a2a' },
      behaviour: { kind: 'idle', face: 0 }, script: 'wren',
    },
    {
      id: 'gatekeeper-bram', name: 'Gatekeeper Bram', role: 'gatekeeper', area: 'meadow', pos: [3, 44.2],
      look: { ...VILLAGER, skin: '#e0b088', shirt: '#2a3a6a', pants: '#2a2a3a', hair: '#8a8a8a', coat: '#3a4a8a', hat: { color: '#c8a030', kind: 'cap' } },
      behaviour: { kind: 'idle', face: Math.PI }, script: 'bram',
    },
    {
      id: 'tamer-rowan', name: 'Tamer Rowan', role: 'trainer', area: 'meadow', pos: [23, 34],
      look: { ...VILLAGER, skin: '#f0c8a0', shirt: '#e84a4a', pants: '#2a2a3a', hair: '#e8c060', hat: { color: '#e84a4a', kind: 'cap' } },
      behaviour: { kind: 'idle', face: -Math.PI * 0.6 }, script: 'trainer',
      team: {
        party: [{ species: 'gnawrat', level: 6 }, { species: 'featherpip', level: 6 }], reward: 2, sight: 7,
        intro: "Rowan: Hey! You've got a creature too? Let's see who trained harder!",
        outro: 'Rowan: Whoa, you two are in sync. Take these Tonics!',
      },
    },
    {
      id: 'scout-tess', name: 'Scout Tess', role: 'trainer', area: 'meadow', pos: [-13, -33],
      look: { ...VILLAGER, skin: '#8a5a3a', shirt: '#e8c03a', pants: '#3a5a3a', hair: '#1a0e0a', hat: { color: '#3a8a4a', kind: 'beanie' }, bag: '#a87a3a' },
      behaviour: { kind: 'patrol', points: [[-11, -29], [-19, -42]], speed: 1.1 }, script: 'trainer',
      team: {
        party: [{ species: 'sparkit', level: 7 }], reward: 2, sight: 7,
        intro: 'Tess: Halt! Nobody passes through my woods without a battle!',
        outro: "Tess: Zapped... Fine, the woods are yours. Watch out deeper in — I've heard giggling near the cliffs.",
      },
    },
    {
      id: 'hiker-brom', name: 'Hiker Brom', role: 'trainer', area: 'meadow', pos: [-51, 15],
      look: { ...VILLAGER, skin: '#c88a5a', shirt: '#8a5a2a', pants: '#4a4a3a', hair: '#3a2a1a', hat: { color: '#a85a2a', kind: 'beanie' }, bag: '#5a6a3a', scale: 1.12 },
      behaviour: { kind: 'idle', face: Math.PI / 2 }, script: 'trainer',
      team: {
        party: [{ species: 'pebblor', level: 8 }, { species: 'pebblor', level: 9 }], reward: 3, sight: 8,
        intro: 'Brom: Ho there! These hills built my creatures tough as stone. Ready?',
        outro: 'Brom: Ha! Solid work. The pass east leads to the Highlands — come back when it\'s cleared.',
      },
    },
    // ---- Training Center interior
    {
      id: 'coach-marla', name: 'Coach Marla', role: 'staff', area: 'training', pos: [0, -9.3],
      look: { ...VILLAGER, skin: '#e8b48a', shirt: '#e8564a', pants: '#2a2a3a', hair: '#c83a2a', coat: '#ffffff', hat: { color: '#e8564a', kind: 'cap' } },
      behaviour: { kind: 'idle', face: 0 }, script: 'marla',
    },
    {
      id: 'trainee-leo', name: 'Trainee Leo', role: 'trainer', area: 'training', pos: [-11, -4],
      look: { ...VILLAGER, skin: '#f0c8a0', shirt: '#7ac86a', hair: '#8a5a2a', scale: 0.85 },
      behaviour: { kind: 'idle', face: Math.PI / 2 }, script: 'training-easy',
    },
    {
      id: 'instructor-sage', name: 'Instructor Sage', role: 'trainer', area: 'training', pos: [-7, -7.5],
      look: { ...VILLAGER, skin: '#a8724a', shirt: '#3a7ad8', pants: '#2a3a5a', hair: '#1a1a1a', coat: '#d8e4f4' },
      behaviour: { kind: 'idle', face: 0 }, script: 'training-normal',
    },
    {
      id: 'master-kato', name: 'Master Kato', role: 'trainer', area: 'training', pos: [-3, -4],
      look: { ...VILLAGER, skin: '#e0b48a', shirt: '#2a2a2a', pants: '#2a2a2a', hair: '#d8d8d8', hat: { color: '#c83a3a', kind: 'beanie' } },
      behaviour: { kind: 'idle', face: -Math.PI / 2 }, script: 'training-hard',
    },
    {
      id: 'operator-byte', name: 'Operator Byte', role: 'staff', area: 'training', pos: [10.6, 1.4],
      look: { ...VILLAGER, skin: '#f0d0b0', shirt: '#5a4ab8', hair: '#3ad8c8', coat: '#2a2a4a' },
      behaviour: { kind: 'idle', face: -Math.PI / 2 }, script: 'byte',
    },
  ],

  buildings: [
    { id: 'training', kind: 'training', pos: [16.5, 6], size: [12, 5.5, 10], rot: -Math.PI / 2, wall: '#f4ece0', roof: '#e8564a', enter: 'training', sign: 'TRAINING CENTER' },
    { id: 'lab', kind: 'lab', pos: [-15, 10], size: [9, 4.6, 8], rot: Math.PI / 2, wall: '#f0f2f4', roof: '#5a8ad8', sign: 'HAZEL LAB' },
    { id: 'house-1', kind: 'house', pos: [-12.5, 25], size: [7, 3.4, 6], rot: Math.PI / 2, wall: '#f2e2c4', roof: '#b8583a' },
    { id: 'house-2', kind: 'house', pos: [12.5, 22], size: [7, 3.4, 6], rot: -Math.PI / 2, wall: '#e8dcc8', roof: '#4a7a5a' },
    { id: 'house-3', kind: 'house', pos: [-12, 37], size: [6.5, 3.2, 6], rot: Math.PI / 2, wall: '#f4e8d0', roof: '#8a5ab8' },
    { id: 'house-4', kind: 'house', pos: [12, 36], size: [6.5, 3.2, 6], rot: -Math.PI / 2, wall: '#efe0c0', roof: '#c88a3a' },
    { id: 'barn', kind: 'barn', pos: [-27, 22], size: [8, 4.5, 7], rot: Math.PI / 2, wall: '#b8483a', roof: '#5a3a2a' },
  ],

  props: [
    { kind: 'well', pos: [0, 24] },
    ...[12, 20, 30, 39].flatMap((z) => [{ kind: 'lamp' as const, pos: [-3.2, z] as [number, number] }, { kind: 'lamp' as const, pos: [3.2, z] as [number, number] }]),
    { kind: 'bench', pos: [4.5, 26], rot: -Math.PI / 2 },
    { kind: 'bench', pos: [-4.5, 21], rot: Math.PI / 2 },
    { kind: 'sign', pos: [3.4, 8], rot: -Math.PI / 2, text: 'village' },
    { kind: 'sign', pos: [-3.2, -1.5], rot: 0, text: 'trail' },
    { kind: 'sign', pos: [84, -26], rot: -Math.PI / 2, text: 'pass' },
    { kind: 'arch', pos: [0, 46.5] },
    { kind: 'statue', pos: [0, 64] },
    { kind: 'fence', pos: [-34, 36], rot: 0, len: 14 },
    { kind: 'fence', pos: [-34, 44], rot: 0, len: 14 },
    { kind: 'fence', pos: [16, 44], rot: 0.35, len: 10 },
    { kind: 'flowerbed', pos: [-8.5, 25] },
    { kind: 'flowerbed', pos: [8.5, 22] },
    { kind: 'flowerbed', pos: [-8, 37] },
    { kind: 'flowerbed', pos: [8, 36] },
    { kind: 'crate', pos: [-21, 25] },
    { kind: 'crate', pos: [-21.5, 26.6] },
    { kind: 'crate', pos: [9.5, 2] },
    { kind: 'ruin', pos: [72, -70] },
    { kind: 'log', pos: [-6, -72], rot: 0.6 },
    { kind: 'cave', pos: [-73, -66], rot: 0.35 },
    { kind: 'gate', pos: [90, -28.5], rot: -1.3 },
  ],

  interactables: [
    { id: 'enter-training', area: 'meadow', pos: [11.2, 6], radius: 2.4, label: 'Enter the Training Center', action: 'enter:training' },
    { id: 'arena-gate', area: 'meadow', pos: [0, 46.5], radius: 3.2, label: 'Pass through the Arena Gate', action: 'gauntlet' },
    { id: 'highland-pass', area: 'meadow', pos: [89, -28], radius: 4, label: 'Travel to Ember Highlands', action: 'exit:ember-highlands' },
    { id: 'sign-village', area: 'meadow', pos: [3.4, 8], radius: 2, label: 'Read the sign', action: 'sign:village' },
    { id: 'sign-trail', area: 'meadow', pos: [-3.2, -1.5], radius: 2, label: 'Read the sign', action: 'sign:trail' },
    { id: 'sign-pass', area: 'meadow', pos: [84, -26], radius: 2, label: 'Read the sign', action: 'sign:pass' },
    { id: 'well', area: 'meadow', pos: [0, 24], radius: 2.2, label: 'Look into the well', action: 'sign:well' },
    { id: 'grotto', area: 'meadow', pos: [-72.5, -64.5], radius: 3, label: 'Peer into the cave', action: 'sign:grotto' },
    { id: 'shrine', area: 'meadow', pos: [72, -70], radius: 3, label: 'Examine the stones', action: 'sign:shrine' },
    { id: 'log', area: 'meadow', pos: [-6, -72], radius: 4, label: 'Look inside the hollow log', action: 'sign:log' },
    // Training Center interior (origin at the hall centre, door on +z)
    { id: 'exit-training', area: 'training', pos: [0, 11], radius: 2.2, label: 'Leave the Training Center', action: 'exit:training' },
    { id: 'dummy', area: 'training', pos: [8, -6], radius: 2.6, label: 'Use the target practice rig', action: 'open:dummy' },
    { id: 'sim-terminal', area: 'training', pos: [12, 3.5], radius: 2.2, label: 'Use the battle simulator', action: 'open:sim' },
    { id: 'challenge-board', area: 'training', pos: [6, 10.2], radius: 2.2, label: 'Check the challenge board', action: 'open:challenges' },
  ],
};

/** Training Center interior: hall half-extents and where you appear on entering. */
export const TRAINING_HALL = { halfX: 14, halfZ: 11.5, entry: [0, 4.5] as [number, number], exitTo: [9.2, 6] as [number, number] };

export const TRAINING_INTERIOR: InteriorDef = {
  id: 'training',
  region: 'verdant-meadow',
  name: 'Training Center',
  parent: 'meadow',
  half: [TRAINING_HALL.halfX, TRAINING_HALL.halfZ],
  entry: TRAINING_HALL.entry,
  entryFacing: Math.PI,
  exitTo: TRAINING_HALL.exitTo,
  exitFacing: -Math.PI / 2,
  music: 'training',
  location: 'training-center',
  backdrop: 'training',
  ceiling: 6.2,
};
