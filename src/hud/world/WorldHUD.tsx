import './world.css';
// Exploration HUD: location banner, quest tracker, interaction prompt, dialogue, toasts, panels and keys.
import { useEffect, useMemo, useState } from 'react';
import { sfx } from '../../audio/soundEngine';
import { useExplore } from '../../store/exploreStore';
import { useGame } from '../../store/gameStore';
import { useParty } from '../../store/partyStore';
import { useWorld } from '../../store/worldStore';
import { getSpecies } from '../../data/species';
import { flushDeferred, runAction } from '../../world/actions';
import { interiorOf, layoutFor } from '../../world/areas';
import { objectiveCount, questAvailable, QUESTS } from '../../world/quests';
import { interact, keys, player } from '../../world/scene/runtime';
import { ChallengePanel, DummyPanel, SimPanel } from './TrainingPanels';
import { QuestLog } from './QuestLog';
import { WorldMap } from './WorldMap';

/** Region line of the location banner (the settlement's name when indoors). */
function regionLabel(area: string) {
  const L = layoutFor(area);
  if (!interiorOf(area)) return L.name;
  return L.locations.find((l) => l.kind === 'village')?.name.replace(/ Village$/, '') ?? L.name;
}

/** Name of the location the player is in right now. */
function useLocationName() {
  const area = useWorld((s) => s.area);
  const [name, setName] = useState('');
  useEffect(() => {
    const tick = () => {
      const cur = useWorld.getState().area;
      const inside = interiorOf(cur);
      if (inside) return setName(inside.name);
      const L = layoutFor(cur);
      let best = '', bd = Infinity;
      for (const l of L.locations) {
        const d = Math.hypot(l.pos[0] - player.x, l.pos[1] - player.z) / l.radius;
        if (d < 1 && d < bd && (!l.hidden || useWorld.getState().discovered.includes(l.id))) {
          bd = d;
          best = l.name;
        }
      }
      setName(best || L.name);
    };
    tick();
    const id = setInterval(tick, 400);
    return () => clearInterval(id);
  }, [area]);
  return name;
}

function QuestTracker() {
  const book = useWorld((s) => s.quests);
  const active = useMemo(() => QUESTS.filter((q) => questAvailable(q, book) && !book[q.id]?.done).slice(0, 2), [book]);
  if (!active.length) return null;
  return (
    <div className="quest-tracker glass">
      <div className="qt-head">
        Quests <kbd>J</kbd>
      </div>
      {active.map((q) => (
        <div key={q.id} className="qt-quest">
          <div className="qt-title">{q.title}</div>
          {q.objectives.map((o) => {
            const n = objectiveCount(q, o, book), max = o.count ?? 1;
            return (
              <div key={o.id} className={`qt-obj ${n >= max ? 'done' : ''}`}>
                {n >= max ? '✔' : '•'} {o.text}
                {max > 1 && ` (${n}/${max})`}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function PartnerChip() {
  const mon = useParty((s) => s.mon);
  const potions = useParty((s) => s.potions);
  if (!mon) return null;
  const ratio = mon.hp / mon.stats.hp;
  return (
    <div className="partner-chip glass">
      <div className="pc-row">
        <b>{getSpecies(mon.speciesId).name}</b> <span>Lv {mon.level}</span>
      </div>
      <div className="hptrack small">
        <div className="hpfill" style={{ width: `${ratio * 100}%`, background: ratio > 0.5 ? 'var(--hp-green)' : ratio > 0.2 ? 'var(--hp-yellow)' : 'var(--hp-red)' }} />
      </div>
      <div className="pc-row muted">
        HP {mon.hp}/{mon.stats.hp} · Tonics {potions}
      </div>
    </div>
  );
}

function DialogueBox() {
  const d = useExplore((s) => s.dialogue);
  const [choice, setChoice] = useState(0);
  useEffect(() => setChoice(0), [d?.speaker, d?.lines, d?.index]);
  if (!d) return null;
  const last = d.index >= d.lines.length - 1;
  const showChoices = last && !!d.choices?.length;
  return (
    <div className="dialogue glass" onClick={() => !showChoices && advanceDialogue()}>
      {d.speaker && <div className="dl-speaker">{d.speaker}</div>}
      <div className="dl-text">{d.lines[d.index]}</div>
      {showChoices ? (
        <div className="dl-choices">
          {d.choices!.map((c, i) => (
            <button
              key={c.label}
              className={`dl-choice ${i === choice ? 'focused' : ''}`}
              onMouseEnter={() => setChoice(i)}
              onClick={(e) => {
                e.stopPropagation();
                chooseOption(i);
              }}
            >
              <kbd>{i + 1}</kbd> {c.label}
            </button>
          ))}
        </div>
      ) : (
        <div className="dl-next">{last ? 'Close' : 'Next'} <kbd>E</kbd></div>
      )}
      <ChoiceKeys count={showChoices ? d.choices!.length : 0} choice={choice} setChoice={setChoice} />
    </div>
  );
}

/** Arrow/W/S navigation for dialogue choices; Enter/E picks the focused one. */
function ChoiceKeys({ count, choice, setChoice }: { count: number; choice: number; setChoice: (n: number) => void }) {
  useEffect(() => {
    if (!count) return;
    const on = (e: KeyboardEvent) => {
      if (e.code === 'ArrowDown' || e.code === 'KeyS') setChoice((choice + 1) % count);
      else if (e.code === 'ArrowUp' || e.code === 'KeyW') setChoice((choice + count - 1) % count);
      else if (/^Digit[1-9]$/.test(e.code)) {
        const i = Number(e.code.slice(5)) - 1;
        if (i < count) chooseOption(i);
        return;
      } else if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        e.stopImmediatePropagation();
        chooseOption(choice);
        return;
      } else return;
      sfx.blip();
    };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  }, [count, choice, setChoice]);
  return null;
}

function chooseOption(i: number) {
  const d = useExplore.getState().dialogue;
  const c = d?.choices?.[i];
  if (!c) return;
  sfx.select();
  useExplore.getState().closeDialogue();
  runAction(c.action);
}

function advanceDialogue() {
  const ex = useExplore.getState();
  const d = ex.dialogue;
  if (!d) return;
  if (d.index < d.lines.length - 1) {
    sfx.text();
    ex.advance();
    return;
  }
  if (d.choices?.length) return; // a choice is required
  ex.closeDialogue();
  if (d.then) runAction(d.then);
}

function Toasts() {
  const toasts = useExplore((s) => s.toasts);
  return (
    <div className="toasts">
      {toasts.map((t) => (
        <div key={t.id} className={`wtoast glass ${t.kind}`}>
          <div className="toast-title">{t.title}</div>
          {t.text && <div className="toast-text">{t.text}</div>}
        </div>
      ))}
    </div>
  );
}

function Prompt() {
  const p = useExplore((s) => s.prompt);
  const blocked = useExplore((s) => !!s.dialogue || !!s.panel);
  if (!p || blocked) return null;
  return (
    <button className="interact-prompt glass" onClick={() => interact.current?.()}>
      <kbd>E</kbd> {p.label}
    </button>
  );
}

export function WorldHUD() {
  const location = useLocationName();
  const panel = useExplore((s) => s.panel);
  const openPanel = useExplore((s) => s.openPanel);
  const area = useWorld((s) => s.area);

  useEffect(() => {
    flushDeferred();
    const onKey = (e: KeyboardEvent) => {
      if (useGame.getState().screen !== 'world') return;
      const ex = useExplore.getState();
      if (ex.transition) return;
      if (e.code === 'Tab') {
        e.preventDefault();
        if (ex.dialogue) return;
        ex.openPanel(ex.panel === 'map' ? null : 'map');
        sfx.select();
        return;
      }
      if (e.code === 'KeyJ' && !ex.dialogue) {
        ex.openPanel(ex.panel === 'quests' ? null : 'quests');
        sfx.select();
        return;
      }
      if (e.code === 'Escape') {
        if (ex.panel) ex.openPanel(null);
        else if (ex.dialogue && !ex.dialogue.choices) ex.closeDialogue();
        else if (ex.dialogue) runAction('none');
        sfx.back();
        return;
      }
      if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') {
        if (e.repeat) return;
        if (ex.dialogue) {
          e.preventDefault();
          advanceDialogue();
        } else if (!ex.panel && interact.current) {
          e.preventDefault();
          keys.clear();
          interact.current();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="screen world-hud">
      <div className="world-top">
        <div className="location-banner glass">
          <div className="lb-region">{regionLabel(area)}</div>
          <div className="lb-name">{location}</div>
        </div>
        <div className="world-buttons">
          <button className="cmd-btn run" onClick={() => openPanel(panel === 'map' ? null : 'map')}>
            Map <kbd>Tab</kbd>
          </button>
          <button className="cmd-btn bag" onClick={() => openPanel(panel === 'quests' ? null : 'quests')}>
            Quests <kbd>J</kbd>
          </button>
        </div>
      </div>
      <PartnerChip />
      <QuestTracker />
      <Toasts />
      <Prompt />
      <DialogueBox />
      <div className="controls-hint">
        <kbd>WASD</kbd> move · <kbd>Shift</kbd> run · drag / <kbd>Q</kbd><kbd>R</kbd> camera · wheel zoom · <kbd>E</kbd> interact
      </div>
      {panel === 'map' && <WorldMap />}
      {panel === 'quests' && <QuestLog />}
      {panel === 'sim' && <SimPanel />}
      {panel === 'dummy' && <DummyPanel />}
      {panel === 'challenges' && <ChallengePanel />}
    </div>
  );
}

/** Full-screen transition overlay (fades between areas, flash into battles). */
export function TransitionOverlay() {
  const t = useExplore((s) => s.transition);
  if (!t) return null;
  return (
    <div key={t.id} className={`world-transition ${t.kind}`}>
      {t.label && <div className="wt-label">{t.label}</div>}
    </div>
  );
}
