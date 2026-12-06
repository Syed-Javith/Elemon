// Training Center panels: battle simulator setup, target-practice rig picker and the challenge board.
import { useState } from 'react';
import { getSpecies } from '../../data/species';
import { TYPE_COLORS, type TypeId } from '../../data/types';
import { useExplore } from '../../store/exploreStore';
import { useParty } from '../../store/partyStore';
import { useWorld } from '../../store/worldStore';
import { startChallenge, startDummy, startSimulation } from '../../world/actions';
import { CHALLENGES, DUMMIES, matchupSummary, ruleText, SIM_SPECIES, speciesTypes } from '../../world/training';

function Head({ title }: { title: string }) {
  return (
    <div className="wp-head">
      <h2>{title}</h2>
      <button className="wp-close" onClick={() => useExplore.getState().openPanel(null)}>
        ✕ <kbd>Esc</kbd>
      </button>
    </div>
  );
}

const Chip = ({ t }: { t: TypeId }) => (
  <span className="type-chip" style={{ background: TYPE_COLORS[t] }}>
    {t}
  </span>
);

function SpeciesSelect({ value, onChange, allowNone }: { value: string; onChange: (v: string) => void; allowNone?: boolean }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {allowNone && <option value="">(none)</option>}
      {SIM_SPECIES.map((id) => (
        <option key={id} value={id}>
          {getSpecies(id).name}
        </option>
      ))}
    </select>
  );
}

export function SimPanel() {
  const mon = useParty((s) => s.mon);
  const [species, setSpecies] = useState(mon?.speciesId ?? 'emberkit');
  const [level, setLevel] = useState(mon?.level ?? 10);
  const [foes, setFoes] = useState<string[]>(['sparkit', '', '']);
  const [foeLevel, setFoeLevel] = useState(mon?.level ?? 10);
  const chosen = foes.filter(Boolean);
  return (
    <div className="world-panel glass sim-panel">
      <Head title="Battle Simulator" />
      <div className="wp-body">
        <p className="muted">Control any creature at any level. Nothing here affects your partner, your items or the Arena Gauntlet.</p>
        <div className="form-row">
          <label>Your creature</label>
          <SpeciesSelect value={species} onChange={setSpecies} />
          <span className="chips">{speciesTypes(species).map((t) => <Chip key={t} t={t} />)}</span>
        </div>
        <div className="form-row">
          <label>Level {level}</label>
          <input type="range" min={2} max={50} value={level} onChange={(e) => setLevel(Number(e.target.value))} />
        </div>
        {foes.map((f, i) => (
          <div key={i} className="form-row">
            <label>Opponent {i + 1}</label>
            <SpeciesSelect value={f} allowNone={i > 0} onChange={(v) => setFoes(foes.map((x, k) => (k === i ? v : x)))} />
            {f && <span className="chips">{speciesTypes(f).map((t) => <Chip key={t} t={t} />)}</span>}
          </div>
        ))}
        <div className="form-row">
          <label>Opponent level {foeLevel}</label>
          <input type="range" min={2} max={50} value={foeLevel} onChange={(e) => setFoeLevel(Number(e.target.value))} />
        </div>
        <button className="cmd-btn fight" disabled={!chosen.length} onClick={() => startSimulation({ species, level, foes: chosen, foeLevel })}>
          Start simulation
        </button>
      </div>
    </div>
  );
}

export function DummyPanel() {
  const mon = useParty((s) => s.mon);
  return (
    <div className="world-panel glass dummy-panel">
      <Head title="Target Practice" />
      <div className="wp-body">
        <p className="muted">
          Rigs never fight back. Each hit reports its damage and type effectiveness, then the rig resets. Choose RUN in battle to stop.
          {mon && ` Your ${getSpecies(mon.speciesId).name} knows: ${mon.moves.map((m) => m.id).join(', ')}.`}
        </p>
        <div className="rig-grid">
          {DUMMIES.map((d) => {
            const types = speciesTypes(d.species);
            const m = matchupSummary(types);
            return (
              <button key={d.id} className="rig-card glass" onClick={() => startDummy(d.id)}>
                <div className="rc-head">
                  <b>{d.label}</b>
                  <span className="chips">{types.map((t) => <Chip key={t} t={t} />)}</span>
                </div>
                <div className="small">
                  <span className="good">Weak to:</span> {m.weak.join(', ') || '—'}
                </div>
                <div className="small">
                  <span className="bad">Resists:</span> {m.resist.join(', ') || '—'}
                  {m.immune.length > 0 && ` · immune: ${m.immune.join(', ')}`}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ChallengePanel() {
  const clears = useWorld((s) => s.challenges);
  const wins = useWorld((s) => s.trainingWins);
  return (
    <div className="world-panel glass challenge-panel">
      <Head title="Challenge Board" />
      <div className="wp-body">
        <p className="muted">Win under a special condition. First clears pay more; every challenge can be repeated. Practice match wins: {wins}.</p>
        {CHALLENGES.map((c) => {
          const n = clears[c.id]?.clears ?? 0;
          return (
            <div key={c.id} className={`quest-card ${n ? 'done' : ''}`}>
              <div className="qc-head">
                <b>{c.title}</b>
                <span className="small">{n ? `Cleared ×${n}` : 'Not cleared'}</span>
              </div>
              <p>{c.desc}</p>
              <div className="qt-obj">Condition: {ruleText(c.rule)}</div>
              <div className="qc-reward">
                Reward: {n ? c.repeatReward : c.reward} Super Tonic{(n ? c.repeatReward : c.reward) > 1 ? 's' : ''}
                {n ? ' (repeat)' : ' (first clear)'}
              </div>
              <button className="cmd-btn fight" onClick={() => startChallenge(c.id)}>
                Take the challenge
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
