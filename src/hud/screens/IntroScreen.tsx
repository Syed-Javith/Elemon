import { useEffect, useState } from 'react';
import { getSpecies, STARTERS } from '../../data/species';
import { TYPE_COLORS } from '../../data/types';
import { useGame } from '../../store/gameStore';
import { useParty } from '../../store/partyStore';
import { useCamera } from '../../store/cameraStore';
import { useWorld } from '../../store/worldStore';
import { cry, sfx } from '../../audio/soundEngine';
import { Typewriter } from '../Typewriter';
import { useMenuKeys } from '../useMenuKeys';

const LINES = [
  'Hello there, and welcome to Elemon Arena! My name is Professor Maple.',
  'Elemons are creatures of living elements. People here train with them, battle with them... and grow alongside them.',
  'The Arena Gauntlet is ten battles: wild Elemons, seasoned tamers, and finally the Champion herself.',
  'Win battles and your partner gains experience. Train it well and it may even evolve!',
  "Now then: I have three Elemons here. Choose the one that will be your partner!",
];

const STAT_KEYS = [
  ['hp', 'HP'],
  ['atk', 'ATK'],
  ['def', 'DEF'],
  ['spa', 'SPA'],
  ['spd', 'SPD'],
  ['spe', 'SPE'],
] as const;

function StarterPick() {
  const setFocusGlobal = useGame((s) => s.setStarterFocus);
  const choose = useParty((s) => s.chooseStarter);
  const setScreen = useGame((s) => s.setScreen);
  const [confirm, setConfirm] = useState<number | null>(null);

  const pick = (i: number) => {
    if (confirm === i) {
      sfx.learn();
      choose(STARTERS[i]);
      setFocusGlobal(-1);
      // a new journey starts in Brookhollow Village
      useWorld.getState().reset();
      setScreen('world');
      return;
    }
    sfx.select();
    setConfirm(i);
    cry(STARTERS[i]);
  };
  const [focus, setFocus] = useMenuKeys({ count: 3, cols: 3, onSelect: pick, onBack: () => setConfirm(null), initial: 1 });
  useEffect(() => setFocusGlobal(confirm ?? focus), [focus, confirm, setFocusGlobal]);

  return (
    <div className="starter-pick">
      {STARTERS.map((id, i) => {
        const sp = getSpecies(id);
        const t = sp.types[0];
        const active = focus === i;
        return (
          <button
            key={id}
            className={`starter-card glass ${active ? 'focused' : ''} ${confirm === i ? 'confirm' : ''}`}
            style={{ '--type': TYPE_COLORS[t] } as React.CSSProperties}
            onMouseEnter={() => setFocus(i)}
            onClick={() => {
              setFocus(i);
              pick(i);
            }}
          >
            <div className="sc-head">
              <span className="sc-name">{sp.name}</span>
              <span className="type-chip" style={{ background: TYPE_COLORS[t] }}>
                {t}
              </span>
            </div>
            <p className="sc-dex">{sp.dex}</p>
            <div className="sc-stats">
              {STAT_KEYS.map(([k, label]) => (
                <div key={k} className="sc-stat">
                  <span>{label}</span>
                  <div className="sc-bar">
                    <div style={{ width: `${(sp.base[k] / 70) * 100}%`, background: TYPE_COLORS[t] }} />
                  </div>
                </div>
              ))}
            </div>
            <div className="sc-evo">
              Evolves at Lv {sp.evoLevel} → {getSpecies(sp.evolvesTo!).name} → Lv {getSpecies(sp.evolvesTo!).evoLevel} →{' '}
              {getSpecies(getSpecies(sp.evolvesTo!).evolvesTo!).name}
            </div>
            <div className="sc-cta">{confirm === i ? `Choose ${sp.name}? Click again ✔` : 'Select'}</div>
          </button>
        );
      })}
    </div>
  );
}

export function IntroScreen() {
  const [line, setLine] = useState(0);
  const done = line >= LINES.length;
  const next = () => {
    sfx.blip();
    setLine((l) => Math.min(LINES.length, l + 1));
  };
  useEffect(() => {
    if (done) return;
    const onKey = (e: KeyboardEvent) => {
      if (['Enter', 'z', 'Z', ' '].includes(e.key)) {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [done]);

  return (
    <div className="screen intro-screen">
      {!done ? (
        <div className="prof-dialog glass" onClick={next}>
          <div className="prof-portrait" aria-hidden>
            <div className="prof-hair" />
            <div className="prof-face">
              <i />
              <i />
            </div>
            <div className="prof-coat" />
          </div>
          <div className="prof-text">
            <div className="prof-name">Prof. Maple</div>
            <Typewriter text={LINES[line]} id={line} />
            <span className="advance-caret">▼</span>
          </div>
          <button
            className="skip-btn"
            onClick={(e) => {
              e.stopPropagation();
              setLine(LINES.length);
            }}
          >
            Skip
          </button>
        </div>
      ) : (
        <>
          <div className="pick-title glass">Choose your partner</div>
          <StarterPick />
        </>
      )}
    </div>
  );
}
