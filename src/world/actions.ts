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
import { areaName, backdropFor, findLocation, findNpc, INTERIORS, interiorOf, layoutFor, regionLayout } from './areas';
import { scriptFor, TEXTS } from './dialogue';
import { useGifts } from '../season/gifts'; // season
import { EncounterDirector, type WildSpawn } from './encounters';
import { canTravel, regionPlayable, requirementChecks, type ProgressView } from './progress';
import { getRegion } from './regions';
import { CHALLENGES, challengePassed, DIFFICULTY, DUMMIES, ruleText, trainingTeam, type BattleStats, type Difficulty } from './training';
import type { AreaId, NpcDef, RegionId, V2 } from './types';

/** Live wild creatures per outdoor area (outlive the scene so spawns persist across battles). */
const directors = new Map<AreaId, EncounterDirector>();
export function directorFor(area: AreaId): EncounterDirector {
  let d = directors.get(area);
  if (!d) directors.set(area, (d = new EncounterDirector(layoutFor(area).habitats)));
  return d;
}
/** The Verdant Meadow director (kept for older callers and tests). */
export const director = directorFor('meadow');
export const worldClock = { t: 0 };

export function progressView(): ProgressView {
  const w = useWorld.getState();
  return { level: useParty.getState().mon?.level ?? 0, defeatedTrainers: w.defeatedTrainers, quests: w.quests };
}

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
  const loc = findLocation(id)?.loc;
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

export function enterInterior(id: AreaId) {
  const i = interiorOf(id);
  if (!i) return;
  fade(() => {
    useWorld.getState().setArea(id, [...i.entry] as V2, i.entryFacing);
    sound.sfx.select();
    if (i.location) discoverLocation(i.location);
    questEvent(`enter:${id}`);
  }, i.name);
}

export function exitInterior(id: AreaId) {
  const i = interiorOf(id);
  if (!i) return;
  fade(() => useWorld.getState().setArea(i.parent, [...i.exitTo] as V2, i.exitFacing), areaName(i.parent));
}

/** Go into an interior, or back out of the current one. */
export function changeArea(area: AreaId) {
  if (interiorOf(area)) enterInterior(area);
  else {
    const cur = useWorld.getState().area;
    if (interiorOf(cur)) exitInterior(cur);
  }
}

/** Travel to another region's outdoor area, arriving by the road from the current region. */
export function travelToRegion(region: RegionId) {
  const L = regionLayout(region);
  if (!L || !canTravel(region, progressView())) return false;
  const from = useWorld.getState().region;
  const arrive = L.arrivals[from] ?? L.arrivals.default ?? { pos: L.spawn, facing: L.spawnFacing };
  useExplore.getState().openPanel(null);
  fade(() => {
    useWorld.getState().setArea(L.area, [...arrive.pos] as V2, arrive.facing);
    questEvent(`visit:${region}`);
  }, L.name);
  return true;
}

export function fastTravel(locationId: string) {
  const found = findLocation(locationId);
  if (!found) return;
  const { layout: L, loc } = found;
  if (L.region !== useWorld.getState().region && !canTravel(L.region, progressView())) return;
  useExplore.getState().openPanel(null);
  const interior = INTERIORS.find((i) => i.region === L.region && i.location === locationId);
  if (interior) {
    enterInterior(interior.id);
    return;
  }
  fade(() => {
    // land just south of the spot, on walkable ground
    useWorld.getState().setArea(L.area, [loc.pos[0], loc.pos[1] + Math.min(4, loc.radius * 0.5)], Math.PI);
  }, loc.name);
}

/** The region gate at the edge of an area: travel if open, otherwise say what's missing. */
function regionGate(region: RegionId) {
  const ex = useExplore.getState();
  const r = getRegion(region);
  const p = progressView();
  const checks = requirementChecks(r, p);
  const missing = checks.filter((c) => !c.ok);
  if (missing.length) {
    ex.say({
      speaker: r.name,
      lines: [`The road to ${r.name} is closed for now.`, `Still needed: ${missing.map((c) => c.text).join(' · ')}.`],
      choices: [{ label: 'Open the world map', action: 'open:map' }, { label: 'OK', action: 'none' }],
    });
  } else if (!regionPlayable(region)) {
    ex.say({ speaker: r.name, lines: [`You meet every requirement for ${r.name}!`, 'Crews are still clearing the road. It opens in a coming update.'], choices: [{ label: 'OK', action: 'none' }] });
  } else {
    ex.say({ speaker: r.name, lines: [`${r.icon} ${r.name} — ${r.tagline}.`, 'Travel there now?'], choices: [{ label: `Travel to ${r.name}`, action: `travel:${region}` }, { label: 'Not yet', action: 'none' }] });
  }
}

function heal(speaker = 'Coach Marla') {
  useParty.getState().heal();
  sound.sfx.heal();
  useExplore.getState().say({ speaker, lines: ['All done! Your partner is fully healed, and your Super Tonics are topped up to 3.'] });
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
      heal(arg || undefined);
      break;
    case 'travel':
      travelToRegion(arg as RegionId);
      break;
    case 'gift': {
      // season
      const n = useGifts.getState().open(arg);
      if (n) {
        sound.sfx.learn();
        notify({ kind: 'reward', title: 'You opened a present!', text: `+${n} Super Tonic${n > 1 ? 's' : ''}` });
      }
      break;
    }
    case 'open':
      ex.openPanel(arg as 'map' | 'quests' | 'sim' | 'dummy' | 'challenges');
      sound.sfx.select();
      break;
    case 'enter':
      enterInterior(arg || 'training');
      break;
    case 'exit':
      if (interiorOf(arg)) exitInterior(arg);
      else regionGate(arg as RegionId);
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

/** After a lost outdoor battle you wake up at the region's healer (outside the Training Center in the meadow). */
function respawnAfterLoss() {
  const L = layoutFor(useWorld.getState().area);
  const healer = INTERIORS.find((i) => i.region === L.region && i.parent === L.area);
  if (healer) {
    useWorld.getState().setArea(L.area, [...healer.exitTo] as V2, healer.exitFacing);
    notify({ kind: 'info', title: `Back at the ${healer.name}`, text: 'Your partner has been healed.' });
  } else {
    const a = L.arrivals.default ?? { pos: L.spawn, facing: L.spawnFacing };
    useWorld.getState().setArea(L.area, [...a.pos] as V2, a.facing);
    notify({ kind: 'info', title: `Back in ${L.name}`, text: 'Your partner has been healed.' });
  }
}

export function startWildBattle(s: WildSpawn) {
  const area = useWorld.getState().area;
  const L = layoutFor(area);
  const h = L.habitats.find((x) => x.id === s.habitat)!;
  directorFor(L.area).consume(s.uid, worldClock.t);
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
      stage, source: 'world', backdrop: h.kind === 'cave' ? 'training' : backdropFor(L.area),
      onFinish: (r) => {
        if (r.outcome === 'won') questEvent('win:wild');
        if (r.outcome === 'lost') respawnAfterLoss();
      },
    },
    `Wild ${getSpecies(s.species).name}!`,
  );
}

export function startTrainerBattle(npcId: string) {
  const npc = findNpc(npcId);
  if (!npc?.team || useWorld.getState().defeatedTrainers.includes(npcId)) return;
  const t = npc.team;
  const stage: GauntletStage = { id: 0, kind: 'trainer', title: npc.name, trainer: npc.name, intro: t.intro, outro: t.outro, party: t.party, reward: t.reward };
  begin(
    {
      stage, source: 'world', backdrop: backdropFor(npc.area),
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
