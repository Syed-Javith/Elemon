// NPC dialogue scripts. Each returns what an NPC says right now, given world and party state.
import { getSpecies } from '../data/species';
import { GAUNTLET } from '../engine/gauntlet';
import type { Dialogue } from '../store/exploreStore';
import { useParty } from '../store/partyStore';
import { explorationProgress, useWorld } from '../store/worldStore';
import { isRare } from './encounters';
import { MEADOW } from './meadow';
import { DIFFICULTY, type Difficulty } from './training';
import type { NpcDef } from './types';

const counters = new Map<string, number>();
const next = (id: string) => {
  const n = counters.get(id) ?? 0;
  counters.set(id, n + 1);
  return n;
};

function fieldNote(i: number): string {
  const h = MEADOW.habitats[i % MEADOW.habitats.length];
  const known = useWorld.getState().discovered.includes(h.id);
  if (!known && h.id === 'mossy-grotto') return 'Field note: there are rumours of a hidden cave somewhere in the north-west woods...';
  const list = h.table.map((e) => `${getSpecies(e.species).name}${isRare(e, h.table) ? ' (rare!)' : ''}`).join(', ');
  return `Field note — ${h.name}: ${list}. Levels ${Math.min(...h.table.map((e) => e.minLevel))}-${Math.max(...h.table.map((e) => e.maxLevel))}.`;
}

export function scriptFor(npc: NpcDef): Dialogue {
  const w = useWorld.getState();
  const mon = useParty.getState().mon;
  const lv = mon?.level ?? 5;
  const first = !w.talked.includes(npc.id);
  switch (npc.script) {
    case 'hazel':
      if (first)
        return {
          speaker: npc.name,
          lines: [
            "Ah, you must be the new trainer! I'm Professor Hazel, the region's creature researcher.",
            `And that must be your ${mon ? getSpecies(mon.speciesId).name : 'partner'}. What a bright pair you make!`,
            'Wild creatures live in the habitats around Brookhollow: tall grass, the woods, the riverbank and the rocky ridge. Walk up to one to battle it.',
            "I've written some tasks in your Quest Log (press J). Press Tab for your map. The Training Center is just east of the square!",
          ],
        };
      return {
        speaker: npc.name,
        lines: [fieldNote(next(npc.id)), `You've charted ${Math.round(explorationProgress(w.discovered) * 100)}% of Verdant Meadow so far.`],
      };
    case 'fern':
      return {
        speaker: npc.name,
        lines: first
          ? [
              'Oh, hello dear. Sit a while, the well water is lovely today.',
              'When I was young we found a cave hidden behind the cliffs, far past Whispering Clearing in the north-west.',
              "Strange giggles echoed inside... I'd bring a strong partner if I were you.",
            ]
          : [['The grotto is behind the tallest cliffs, north-west. Follow the forest trail to its end.', 'Have you seen the old stones across the river? Older than the village itself.', 'My knees say rain is coming. My knees are usually wrong.'][next(npc.id) % 3]],
      };
    case 'pip':
      return {
        speaker: npc.name,
        lines: [
          [
            'Whoa, is that YOUR creature?! When I grow up I\'m gonna have ten!',
            'Featherpips love Sunny Meadow. I tried to catch one with a bucket. Didn\'t work.',
            'Did you know the Training Center has a robot simulator? It\'s SO cool.',
            "I hid my snack in a hollow log in the woods. Don't tell anyone!",
          ][next(npc.id) % 4],
        ],
      };
    case 'odo':
      return {
        speaker: npc.name,
        lines: [
          [
            "Mornin'! Mind the fences. Breezy Field's where the wind always blows.",
            'Some days the grass in Breezy Field crackles with sparks. A yellow critter with a zig-zag tail, I reckon.',
            'Pebblors keep rolling down from the ridge out west and flattening my turnips.',
          ][next(npc.id) % 3],
        ],
      };
    case 'wren':
      return {
        speaker: npc.name,
        lines: first
          ? [
              "Welcome to the trailhead! I'm Ranger Wren. I keep watch over every path in Verdant Meadow.",
              'North takes you into Whispering Woods. East is the river road to Highland Pass. West climbs to Pebble Ridge.',
              'There are seven more regions beyond the meadow. Most are still wild and uncharted, but the map shows what we know.',
            ]
          : ['Need directions? The world map shows everything you\'ve discovered.'],
        choices: [
          { label: 'Open the world map', action: 'open:map' },
          { label: 'Any tips?', action: 'say:wren-tip' },
          { label: 'Bye', action: 'none' },
        ],
      };
    case 'bram': {
      const stage = useParty.getState().stage;
      const done = stage >= GAUNTLET.length;
      return {
        speaker: npc.name,
        lines: [
          'Beyond this gate stands the Elemon Arena, home of the 10-battle Gauntlet.',
          done ? 'You are the reigning Champion! The Arena halls are always open to you.' : `Your record: ${stage}/10 battles cleared. Next up: ${GAUNTLET[stage].trainer ?? GAUNTLET[stage].title}.`,
        ],
        choices: [
          { label: 'Enter the Arena', action: 'gauntlet' },
          { label: 'Not yet', action: 'none' },
        ],
      };
    }
    case 'trainer': {
      const t = npc.team!;
      if (w.defeatedTrainers.includes(npc.id)) return { speaker: npc.name, lines: [t.outro.replace(/^[^:]+:\s*/, '')] };
      return {
        speaker: npc.name,
        lines: [t.intro.replace(/^[^:]+:\s*/, ''), `(${t.party.map((p) => `${getSpecies(p.species).name} Lv ${p.level}`).join(', ')})`],
        choices: [
          { label: 'Battle!', action: `battle:${npc.id}` },
          { label: 'Maybe later', action: 'none' },
        ],
      };
    }
    case 'marla':
      return {
        speaker: npc.name,
        lines: first
          ? [
              "Welcome to the Brookhollow Training Center! I'm Coach Marla.",
              'Practice matches are on the left, target practice on the right, the simulator by the east wall and challenges on the board by the door.',
              'None of it affects your Arena Gauntlet record. And I can heal your partner any time!',
            ]
          : ['Back again? How can I help?'],
        choices: [
          { label: 'Heal my partner', action: 'heal' },
          { label: 'How does training work?', action: 'say:marla-help' },
          { label: 'Bye', action: 'none' },
        ],
      };
    case 'training-easy':
    case 'training-normal':
    case 'training-hard': {
      const d = npc.script.split('-')[1] as Difficulty;
      const D = DIFFICULTY[d];
      const lvls = D.levelOffset.map((o) => Math.max(2, lv + o));
      return {
        speaker: npc.name,
        lines: [
          d === 'easy' ? "H-hi! I'm still learning. Want a practice match?" : d === 'normal' ? 'A balanced spar sharpens the mind. Shall we?' : 'Only those who seek defeat grow strong. Face me.',
          `${D.label} match: ${D.count} creature${D.count > 1 ? 's' : ''}, around Lv ${lvls.join('/')}. Reward: ${D.reward} Super Tonic${D.reward > 1 ? 's' : ''} + EXP.`,
        ],
        choices: [
          { label: `Battle (${D.label})`, action: `training:${d}` },
          { label: 'Not now', action: 'none' },
        ],
      };
    }
    case 'byte':
      return {
        speaker: npc.name,
        lines: [
          'Beep! Operator Byte here. The simulator lets you control ANY creature at ANY level against opponents you choose.',
          'Test combinations and type matchups risk-free. Nothing carries over to your partner.',
        ],
        choices: [
          { label: 'Start a simulation', action: 'open:sim' },
          { label: 'Bye', action: 'none' },
        ],
      };
    default:
      return { speaker: npc.name, lines: ['...'] };
  }
}

/** Short texts used by `say:` and `sign:` actions. */
export const TEXTS: Record<string, Dialogue> = {
  'wren-tip': { speaker: 'Ranger Wren', lines: ['Rare creatures sparkle. They show up less often, so keep checking different habitats!', 'If your partner is hurt, Coach Marla at the Training Center will heal it for free.'] },
  'marla-help': {
    speaker: 'Coach Marla',
    lines: [
      'Practice matches give EXP and Tonics and you can repeat them. Easy, Normal and Hard scale with your level.',
      'The target rigs never fight back. Hit them and read the damage and type multiplier.',
      'Challenges ask you to win under a condition, like within 3 turns or without items. The first clear pays best!',
    ],
  },
  village: { speaker: 'Sign', lines: ['BROOKHOLLOW VILLAGE', '→ East: Training Center   ← West: Hazel Lab   ↓ South: Arena Gate   ↑ North: Trailhead'] },
  trail: { speaker: 'Sign', lines: ['MEADOW TRAILHEAD', '↑ Whispering Woods   → Silverbrook River & Highland Pass   ← Pebble Ridge'] },
  pass: { speaker: 'Sign', lines: ['HIGHLAND PASS', 'Ember Highlands ahead. Warning: rockslide! Path closed until further notice.'] },
  well: { speaker: '', lines: ['You peer into the well. A cool breeze rises from the dark water. Your partner leans over curiously.'] },
  grotto: { speaker: '', lines: ['Damp air drifts out of the cave mouth. Glowing moss lights the walls... something giggles in the dark.'] },
  shrine: { speaker: '', lines: ['Weathered stones stand in a ring. Faded carvings show eight lands under one sun. A map of the regions, perhaps?'] },
  log: { speaker: '', lines: ['Inside the hollow log you find... a half-eaten sandwich. This must be Pip\'s snack. You leave it be.'] },
};
