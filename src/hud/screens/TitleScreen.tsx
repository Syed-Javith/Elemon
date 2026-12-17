import { useParty } from '../../store/partyStore';
import { useGame } from '../../store/gameStore';
import { useCamera } from '../../store/cameraStore';
import { sfx, unlockAudio } from '../../audio/soundEngine';
import { useMenuKeys } from '../useMenuKeys';
import { SeasonRibbon } from '../../season/SeasonRibbon'; // season

export function TitleScreen() {
  const hasSave = useParty((s) => !!s.mon);
  const setScreen = useGame((s) => s.setScreen);
  const reset = useParty((s) => s.reset);

  const go = (cont: boolean) => {
    unlockAudio();
    sfx.select();
    if (cont) {
      setScreen('world');
    } else {
      reset();
      setScreen('intro');
      useCamera.getState().setShot('starters');
    }
  };
  const items = hasSave ? [() => go(true), () => go(false)] : [() => go(false)];
  const [focus, setFocus] = useMenuKeys({ count: items.length, onSelect: (i) => items[i]() });

  return (
    <div className="screen title-screen">
      <div className="logo">
        <div className="logo-sub">A 3D creature battle RPG</div>
        <h1>
          ELEMON <span>ARENA</span>
        </h1>
        <SeasonRibbon /> {/* season */}
        <div className="logo-tag">Train · Battle · Evolve</div>
      </div>
      <div className="title-menu glass">
        {hasSave && (
          <button className={`cmd-btn fight ${focus === 0 ? 'focused' : ''}`} onMouseEnter={() => setFocus(0)} onClick={() => go(true)}>
            CONTINUE
          </button>
        )}
        <button
          className={`cmd-btn ${hasSave ? 'run' : 'fight'} ${focus === (hasSave ? 1 : 0) ? 'focused' : ''}`}
          onMouseEnter={() => setFocus(hasSave ? 1 : 0)}
          onClick={() => go(false)}
        >
          {hasSave ? 'NEW GAME' : 'PRESS START'}
        </button>
        <div className="hint">
          Mouse or keyboard: <kbd>←↑↓→</kbd> move · <kbd>Z</kbd>/<kbd>Enter</kbd> confirm · <kbd>X</kbd>/<kbd>Esc</kbd> back
        </div>
      </div>
    </div>
  );
}
