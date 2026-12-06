// Side effects of exploration: dialogue, quests, rewards, area changes and starting battles from the world.
import { getSpecies } from '../data/species';
import { createMon } from '../engine/stats';
import type { GauntletStage } from '../engine/gauntlet';
import * as sound from '../audio/soundEngine';
import { useBattle, type EncounterDef } from '../store/battleStore';
import { useCamera } from '../store/cameraStore';
import { useExplore, type Toast } from '../store/exploreStore';
import { useGame } from '../store/gameStore';
import { useParty } from '../store/partyStore';
import { useWorld } from '../store/worldStore';
import { scriptFor, TEXTS } from './dialogue';
import { EncounterDirector, type WildSpawn } from './encounters';
import { MEADOW, TRAINING_HALL } from './meadow';
import { getRegion } from './regions';
import { CHALLENGES, challengePassed, DIFFICULTY, DUMMIES, ruleText, trainingTeam, type BattleStats, type Difficulty } from './training';
import type { NpcDef, RegionId, V2 } from './types';

/** Live wild creatures for the meadow (outlives the scene so spawns persist across battles). */
export const director = new EncounterDirector(MEADOW.habitats);
export const worldClock = { t: 0 };

// Toasts raised while a battle is on screen are shown once you're back in the world.
const deferred: Omit<Toast, 'id'>[] = [];
export function notify(t: Omit<Toast, 'id'>) {
  if (useGame.getState().screen === 'world') useExplore.getState().toast(t);
  else deferred.push(t);
}
export function flushDeferred() {
  while (deferred.length) useExplore.getState().toast(deferred.shift()!);
}

export function questEvent(event: string) {
  const done = useWorld.getState().fire(event);
  for (const q of done) {
    useParty.getState().addPotions(q.reward.tonics);
    notify({ kind: 'quest', title: `Quest complete: ${q.title}`, text: `Reward: ${q.reward.text}` });
    sound.sfx.levelUp();
  }
}

export function discoverLocation(id: string) {
  if (!useWorld.getState().discover(id)) return;
  const loc = MEADOW.locations.find((l) => l.id === id);
  if (loc) notify({ kind: 'discover', title: loc.hidden ? `Hidden spot found: ${loc.name}` : `Discovered: ${loc.name}`, text: loc.blurb });
  sound.sfx.learn();
  questEvent(`discover:${id}`);
}

export function talkTo(npc: NpcDef) {
  const d = scriptFor(npc);
  useWorld.getState().talk(npc.id);
  sound.sfx.text();
  useExplore.getState().say(d);
  questEvent(`talk:${npc.id}`);
}

/** Fade to black, run `fn`, fade back in. */
function fade(fn: () => void, label?: string) {
  const ex = useExplore.getState();
  ex.setTransition({ kind: 'fade', label, id: Date.now() });
  setTimeout(() => {
    fn();
    setTimeout(() => useExplore.getState().setTransition(null), 350);
  }, 450);
}

export function changeArea(area: 'meadow' | 'training') {
  fade(() => {
    if (area === 'training') {
      useWorld.getState().setArea('training', [...TRAINING_HALL.entry] as V2, Math.PI);
      sound.sfx.select();
      discoverLocation('training-center');
      questEvent('enter:training');
    } else {
      useWorld.getState().setArea('meadow', [...TRAINING_HALL.exitTo] as V2, -Math.PI / 2);
    }
  }, area === 'training' ? 'Training Center' : 'Verdant Meadow');
}

export function fastTravel(locationId: string) {
  const loc = MEADOW.locations.find((l) => l.id === locationId);
  if (!loc) return;
  useExplore.getState().openPanel(null);
  if (locationId === 'training-center') {
    changeArea('training');
    return;
  }
  fade(() => {
    // land just south of the spot, on walkable ground
    useWorld.getState().setArea('meadow', [loc.pos[0], loc.pos[1] + Math.min(4, loc.radius * 0.5)], Math.PI);
  }, loc.name);
}

function heal() {
  useParty.getState().heal();
  sound.sfx.heal();
  useExplore.getState().say({ speaker: 'Coach Marla', lines: ['All done! Your partner is fully healed, and your Super Tonics are topped up to 3.'] });
}

export function runAction(action: string) {
  const ex = useExplore.getState();
  const [kind, arg] = action.split(/:(.*)/s);
  if (kind !== 'say' && kind !== 'heal') ex.closeDialogue();
  switch (kind) {
    case 'none':
      ex.closeDialogue();
      break;
    case 'say':
    case 'sign':
      ex.say(TEXTS[arg] ?? { speaker: '', lines: ['...'] });
      break;
    case 'heal':
      heal();
      break;
    case 'open':
      ex.openPanel(arg as 'map' | 'quests' | 'sim' | 'dummy' | 'challenges');
      sound.sfx.select();
      break;
    case 'enter':
      changeArea('training');
      break;
    case 'exit':
      if (arg === 'training') changeArea('meadow');
      else {
        const r = getRegion(arg as RegionId);
        ex.say({ speaker: 'Highland Pass', lines: [`The road to ${r.name} is blocked by a rockslide.`, `Unlock requirement: ${r.unlock?.text ?? '—'}. This region opens in a future update.`], choices: [{ label: 'Open the world map', action: 'open:map' }, { label: 'OK', action: 'none' }] });
      }
      break;
    case 'gauntlet':
      fade(() => {
        useGame.getState().setScreen('hub');
        useCamera.getState().setShot('hub');
      }, 'Elemon Arena');
      break;
    case 'battle':
      startTrainerBattle(arg);
      break;
    case 'training':
      startTrainingBattle(arg as Difficulty);
      break;
  }
}

// ---------------------------------------------------------------- battles

function begin(def: EncounterDef, label: string) {
  if (!useParty.getState().mon) return;
  const ex = useExplore.getState();
  ex.closeDialogue();
  ex.openPanel(null);
  ex.setPrompt(null);
  ex.setTransition({ kind: 'battle', label, id: Date.now() });
  sound.music.stop();
  sound.sfx.sendOut();
  setTimeout(() => {
    useBattle.getState().startEncounter(def);
    setTimeout(() => useExplore.getState().setTransition(null), 250);
  }, 900);
}

/** After a lost outdoor battle you wake up outside the Training Center. */
function respawnAfterLoss() {
  useWorld.getState().setArea('meadow', [...TRAINING_HALL.exitTo] as V2, -Math.PI / 2);
  notify({ kind: 'info', title: 'Back at the Training Center', text: 'Your partner has been healed.' });
}

export function startWildBattle(s: WildSpawn) {
  const h = MEADOW.habitats.find((x) => x.id === s.habitat)!;
  director.consume(s.uid, worldClock.t);
  useWorld.getState().recordEncounter(s.species);
  questEvent('encounter');
  questEvent(`seen:${s.species}`);
  const stage: GauntletStage = {
    id: 0, kind: 'wild', title: h.name,
    intro: s.rare ? `Something rare sparkles in ${h.name}!` : `Something stirs in ${h.name}...`,
    party: [{ species: s.species, level: s.level }], reward: 0,
  };
  begin(
    {
      stage, source: 'world', backdrop: h.kind === 'cave' ? 'training' : 'meadow',
      onFinish: (r) => {
        if (r.outcome === 'won') questEvent('win:wild');
        if (r.outcome === 'lost') respawnAfterLoss();
      },
    },
    `Wild ${getSpecies(s.species).name}!`,
  );
}

export function startTrainerBattle(npcId: string) {
  const npc = MEADOW.npcs.find((n) => n.id === npcId);
  if (!npc?.team || useWorld.getState().defeatedTrainers.includes(npcId)) return;
  const t = npc.team;
  const stage: GauntletStage = { id: 0, kind: 'trainer', title: npc.name, trainer: npc.name, intro: t.intro, outro: t.outro, party: t.party, reward: t.reward };
  begin(
    {
      stage, source: 'world', backdrop: 'meadow',
      onFinish: (r) => {
        if (r.outcome === 'won') {
          useWorld.getState().defeatTrainer(npcId);
          questEvent(`defeat:${npcId}`);
        }
        if (r.outcome === 'lost') respawnAfterLoss();
      },
    },
    `${npc.name} wants to battle!`,
  );
}

export function startTrainingBattle(d: Difficulty) {
  const mon = useParty.getState().mon;
  if (!mon) return;
  const D = DIFFICULTY[d];
  const stage: GauntletStage = {
    id: 0, kind: 'trainer', title: `${D.label} practice`, trainer: D.trainer,
    intro: `${D.trainer}: ${D.label} practice match. Begin!`, outro: `${D.trainer}: Good match! Come back any time.`,
    party: trainingTeam(d, mon.level, Math.random), reward: D.reward,
  };
  begin(
    {
      stage, source: 'world', backdrop: 'training',
      onFinish: (r) => {
        if (r.outcome === 'won') useWorld.getState().addTrainingWin();
        if (r.outcome !== 'fled') questEvent('train');
      },
    },
    `${D.label} practice match`,
  );
}

export interface SimSetup {
  species: string;
  level: number;
  foes: string[];
  foeLevel: number;
}

export function startSimulation(s: SimSetup) {
  const stage: GauntletStage = {
    id: 0, kind: 'trainer', title: 'Simulation', trainer: 'The simulator',
    intro: 'Simulation loaded. Nothing that happens here affects your partner.',
    party: s.foes.map((f) => ({ species: f, level: s.foeLevel })), reward: 0,
  };
  begin(
    { stage, source: 'world', backdrop: 'training', mode: 'sim', rental: createMon(s.species, s.level), onFinish: (r) => r.outcome !== 'fled' && questEvent('train') },
    'Simulation start',
  );
}

export function startDummy(id: string) {
  const d = DUMMIES.find((x) => x.id === id) ?? DUMMIES[0];
  const lv = useParty.getState().mon?.level ?? 5;
  const stage: GauntletStage = {
    id: 0, kind: 'trainer', title: d.label, trainer: 'The practice rig',
    intro: `${d.label} online. It won't fight back. Choose RUN when you're done.`,
    party: [{ species: d.species, level: lv }], reward: 0,
  };
  begin(
    { stage, source: 'world', backdrop: 'training', mode: 'dummy', onFinish: (r: BattleStats) => r.turns > 0 && questEvent('train') },
    'Target practice',
  );
}

export function startChallenge(id: string) {
  const c = CHALLENGES.find((x) => x.id === id);
  const mon = useParty.getState().mon;
  if (!c || !mon) return;
  const party = c.opponents(mon.level, getSpecies(mon.speciesId).types, Math.random);
  const stage: GauntletStage = {
    id: 0, kind: 'trainer', title: c.title, trainer: 'Challenge Coordinator',
    intro: `Challenge: ${c.title}. Condition: ${ruleText(c.rule)}.`, party, reward: 0,
  };
  begin(
    {
      stage, source: 'world', backdrop: 'training',
      onFinish: (r) => {
        if (r.outcome === 'fled') return;
        questEvent('train');
        if (challengePassed(c.rule, r)) {
          const clears = useWorld.getState().clearChallenge(c.id);
          const reward = clears === 1 ? c.reward : c.repeatReward;
          useParty.getState().addPotions(reward);
          notify({ kind: 'reward', title: `Challenge cleared: ${c.title}`, text: `+${reward} Super Tonic${reward > 1 ? 's' : ''}${clears > 1 ? ' (repeat clear)' : ''}` });
        } else notify({ kind: 'info', title: `Challenge failed: ${c.title}`, text: `Condition not met: ${ruleText(c.rule)}.` });
      },
    },
    `Challenge: ${c.title}`,
  );
}
