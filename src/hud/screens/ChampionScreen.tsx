import { useEffect } from 'react';
import { getSpecies } from '../../data/species';
import { TYPE_COLORS } from '../../data/types';
import { useCamera } from '../../store/cameraStore';
import { useGame } from '../../store/gameStore';
import { useParty } from '../../store/partyStore';
import { cry, sfx } from '../../audio/soundEngine';
import { useMenuKeys } from '../useMenuKeys';

export function ChampionScreen() {
  const mon = useParty((s) => s.mon);
  const wins = useParty((s) => s.wins);
  const reset = useParty((s) => s.reset);
  const setScreen = useGame((s) => s.setScreen);

  useEffect(() => {
    useCamera.getState().setShot('champion');
    sfx.championFanfare();
    if (mon) setTimeout(() => cry(mon.speciesId), 2600);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toHub = () => {
    sfx.back();
    setScreen('hub');
  };
  const newGame = () => {
    sfx.select();
    reset();
    setScreen('intro');
    useCamera.getState().setShot('starters');
  };
  const acts = [toHub, newGame];
  const [focus, setFocus] = useMenuKeys({ count: 2, cols: 2, onSelect: (i) => acts[i]() });

  if (!mon) return null;
  const sp = getSpecies(mon.speciesId);
  return (
    <div className="screen champion-screen">
      <div className="confetti" aria-hidden>
        {Array.from({ length: 60 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 12) * 0.25}s`, background: ['#ff7a2f', '#3d8bff', '#4cc85a', '#ffd23d', '#b157d6'][i % 5] }} />
        ))}
      </div>
      <div className="champ-banner">
        <div className="logo-sub">Hall of Fame</div>
        <h1>CHAMPION!</h1>
      </div>
      <div className="champ-card glass">
        <div className="pc-name">{sp.name}</div>
        <div className="np-types center">
          {sp.types.map((t) => (
            <span key={t} className="type-chip" style={{ background: TYPE_COLORS[t] }}>
              {t}
            </span>
          ))}
        </div>
        <div className="champ-stats">
          <div>
            <b>Lv {mon.level}</b>
            <span>Level</span>
          </div>
          <div>
            <b>{wins}</b>
            <span>Battles won</span>
          </div>
          <div>
            <b>{mon.stats.atk + mon.stats.def + mon.stats.spa + mon.stats.spd + mon.stats.spe + mon.stats.hp}</b>
            <span>Stat total</span>
          </div>
        </div>
        <p className="modal-sub">You and {sp.name} conquered the Elemon Arena Gauntlet. Congratulations, Champion!</p>
        <div className="champ-actions">
          <button className={`cmd-btn bag ${focus === 0 ? 'focused' : ''}`} onMouseEnter={() => setFocus(0)} onClick={toHub}>
            BACK TO HUB
          </button>
          <button className={`cmd-btn fight ${focus === 1 ? 'focused' : ''}`} onMouseEnter={() => setFocus(1)} onClick={newGame}>
            NEW GAME
          </button>
        </div>
      </div>
    </div>
  );
}
