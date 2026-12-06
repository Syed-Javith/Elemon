export interface GauntletStage {
  id: number;
  kind: 'wild' | 'trainer' | 'champion';
  title: string;
  trainer?: string;
  intro: string;
  outro?: string;
  party: { species: string; level: number }[];
  reward: number; // Super Tonics granted on clear
}

export const GAUNTLET: GauntletStage[] = [
  { id: 1, kind: 'wild', title: 'Tall Grass', intro: 'Something rustles in the tall grass...', party: [{ species: 'gnawrat', level: 5 }], reward: 0 },
  { id: 2, kind: 'wild', title: 'Flagpole Perch', intro: 'A bird swoops down from the flagpoles!', party: [{ species: 'featherpip', level: 7 }], reward: 1 },
  {
    id: 3, kind: 'trainer', title: 'Rookie Tamer', trainer: 'Rookie Tamer Juno',
    intro: "Rookie Tamer Juno: My first real match! Don't go easy on me!",
    outro: 'Juno: Aww... I need more training!',
    party: [{ species: 'gnawrat', level: 8 }, { species: 'featherpip', level: 9 }], reward: 1,
  },
  { id: 4, kind: 'wild', title: 'Crackling Meadow', intro: 'The air crackles with static!', party: [{ species: 'sparkit', level: 11 }], reward: 1 },
  {
    id: 5, kind: 'trainer', title: 'Ranger', trainer: 'Ranger Kel',
    intro: 'Ranger Kel: The arena trails are rough. Let me test your partner!',
    outro: "Kel: You've got a sturdy bond. Keep climbing!",
    party: [{ species: 'pebblor', level: 13 }, { species: 'sparkit', level: 14 }], reward: 2,
  },
  { id: 6, kind: 'wild', title: 'Misty Hollow', intro: 'A chill runs down your spine... something giggles in the mist.', party: [{ species: 'wispook', level: 17 }], reward: 1 },
  {
    id: 7, kind: 'trainer', title: 'Scholar', trainer: 'Scholar Ines',
    intro: "Scholar Ines: I've studied every type matchup. Theory, meet practice!",
    outro: 'Ines: Fascinating! I must revise my notes.',
    party: [{ species: 'cindhound', level: 20 }, { species: 'wispook', level: 21 }], reward: 2,
  },
  {
    id: 8, kind: 'trainer', title: 'Ace Tamer', trainer: 'Ace Tamer Dorian',
    intro: 'Ace Tamer Dorian: Only aces reach the upper bracket. Prove you belong!',
    outro: 'Dorian: Hmph. You really are an ace.',
    party: [{ species: 'pebblor', level: 24 }, { species: 'serpentide', level: 25 }], reward: 2,
  },
  {
    id: 9, kind: 'trainer', title: 'Elite', trainer: 'Elite Vesper',
    intro: "Elite Vesper: Beyond me waits the Champion. You won't get that far.",
    outro: 'Vesper: Go on. The Champion is expecting you.',
    party: [{ species: 'cindhound', level: 28 }, { species: 'wispook', level: 29 }, { species: 'serpentide', level: 30 }], reward: 3,
  },
  {
    id: 10, kind: 'champion', title: 'Champion', trainer: 'Champion Aurelia',
    intro: 'Champion Aurelia: Welcome to the summit. Show me everything you and your partner have become!',
    outro: 'Aurelia: Magnificent... You are the new Champion of Elemon Arena!',
    party: [{ species: 'wispook', level: 34 }, { species: 'serpentide', level: 35 }, { species: 'wyrmlord', level: 37 }], reward: 0,
  },
];
