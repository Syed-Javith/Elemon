import { useEffect, useState } from 'react';
import { getMove } from '../../data/moves';
import { getSpecies } from '../../data/species';
import { TYPE_COLORS } from '../../data/types';
import { GAUNTLET } from '../../engine/gauntlet';
import { useBattle } from '../../store/battleStore';
import { useCamera } from '../../store/cameraStore';
import { useFx } from '../../store/fxStore';
import { useGame } from '../../store/gameStore';
import { useParty } from '../../store/partyStore';
import { cry, sfx, unlockAudio } from '../../audio/soundEngine';
import { hpColor, XpBar } from '../Nameplate';
import { useMenuKeys } from '../useMenuKeys';

const STATUS_LABEL = { burn: 'Burned', poison: 'Poisoned', paralyze: 'Paralyzed' } as const;

function PartyCard() {
  const mon = useParty((s) => s.mon)!;
  const sp = getSpecies(mon.speciesId);
  const ratio = mon.hp / mon.stats.hp;
  const next = sp.evolvesTo ? `Evolves into ${getSpecies(sp.evolvesTo).name} at Lv ${sp.evoLevel}` : 'Final form';
  return (
    <div className="party-card glass">
      <div className="pc-head">
        <div>
          <div className="pc-name">{sp.name}</div>
          <div className="np-types">
            {sp.types.map((t) => (
              <span key={t} className="type-chip" style={{ background: TYPE_COLORS[t] }}>
                {t}
              </span>
            ))}
            {mon.status && <span className={`status-badge ${mon.status}`}>{STATUS_LABEL[mon.status]}</span>}
          </div>
        </div>
        <div className="pc-level">Lv {mon.level}</div>
      </div>
      <div className="hpbar big">
        <span>HP</span>
        <div className="hptrack">
          <div className="hpfill" style={{ width: `${ratio * 100}%`, background: hpColor(ratio) }} />
        </div>
        <b>
          {mon.hp}/{mon.stats.hp}
        </b>
      </div>
      <XpBar level={mon.level} xp={mon.xp} />
      <div className="pc-evo">{next}</div>
      <div className="pc-stats">
        {(
          [
            ['atk', 'ATK'],
            ['def', 'DEF'],
            ['spa', 'SPA'],
            ['spd', 'SPD'],
            ['spe', 'SPE'],
          ] as const
        ).map(([k, l]) => (
          <div key={k}>
            <span>{l}</span>
            <b>{mon.stats[k]}</b>
          </div>
        ))}
      </div>
      <div className="pc-moves">
        {mon.moves.map((m) => {
          const mv = getMove(m.id);
          return (
            <div key={m.id} className="pc-move" style={{ borderColor: TYPE_COLORS[mv.type] }}>
              <span>{mv.name}</span>
              <small>
                PP {m.pp}/{mv.pp}
              </small>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Ladder() {
  const stage = useParty((s) => s.stage);
  return (
    <div className="ladder glass">
      <div className="ladder-title">Arena Gauntlet</div>
      {GAUNTLET.map((g, i) => (
        <div key={g.id} className={`rung ${i < stage ? 'cleared' : i === stage ? 'next' : 'locked'} ${g.kind}`}>
          <span className="rung-num">{g.id}</span>
          <span className="rung-title">{g.trainer ?? `Wild · ${g.title}`}</span>
          <span className="rung-lv">Lv {Math.max(...g.party.map((p) => p.level))}</span>
          <span className="rung-mark">{i < stage ? '✔' : i === stage ? '▶' : '🔒'}</span>
        </div>
      ))}
    </div>
  );
}

export function HubScreen() {
  const stage = useParty((s) => s.stage);
  const mon = useParty((s) => s.mon);
  const potions = useParty((s) => s.potions);
  const heal = useParty((s) => s.heal);
  const champion = useParty((s) => s.champion);
  const setScreen = useGame((s) => s.setScreen);
  const startBattle = useBattle((s) => s.startBattle);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    useCamera.getState().setShot('hub');
    if (mon) setTimeout(() => cry(mon.speciesId), 300);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  if (!mon) return null;
  const done = stage >= GAUNTLET.length;
  const next = GAUNTLET[Math.min(stage, GAUNTLET.length - 1)];

  const doHeal = () => {
    unlockAudio();
    heal();
    useGame.getState().markHealed();
    useFx.getState().spawn('heal', 'player', 'player', '#7dffa8', 1.4);
    useFx.getState().anim('player', 'buff');
    sfx.heal();
    setToast('Your partner is fully healed! Super Tonics restocked.');
  };
  const doBattle = () => {
    unlockAudio();
    if (done) {
      setScreen('champion');
      return;
    }
    sfx.select();
    startBattle(stage);
  };
  const toTitle = () => {
    sfx.back();
    setScreen('title');
    useCamera.getState().setShot('title');
  };
  const toMeadow = () => {
    sfx.select();
    setScreen('world');
  };
  const actions = [doBattle, doHeal, toMeadow, toTitle];
  const [focus, setFocus] = useMenuKeys({ count: actions.length, onSelect: (i) => actions[i](), initial: 0 });

  return (
    <div className="screen hub-screen">
      <Ladder />
      <div className="hub-right">
        <PartyCard />
        <div className="hub-actions glass">
          <button className={`cmd-btn fight ${focus === 0 ? 'focused' : ''}`} onMouseEnter={() => setFocus(0)} onClick={doBattle}>
            {done ? '🏆 HALL OF FAME' : `⚔ BATTLE ${next.id}: ${next.trainer ?? next.title}`}
          </button>
          <button className={`cmd-btn bag ${focus === 1 ? 'focused' : ''}`} onMouseEnter={() => setFocus(1)} onClick={doHeal}>
            ✚ HEALING STATION <small>Tonics ×{potions}</small>
          </button>
          <button className={`cmd-btn bag ${focus === 2 ? 'focused' : ''}`} onMouseEnter={() => setFocus(2)} onClick={toMeadow}>
            🌿 BACK TO VERDANT MEADOW
          </button>
          <button className={`cmd-btn run ${focus === 3 ? 'focused' : ''}`} onMouseEnter={() => setFocus(3)} onClick={toTitle}>
            TITLE SCREEN
          </button>
          {champion && <div className="hint">You are the Champion! Start a New Game from the title screen for another run.</div>}
        </div>
      </div>
      {toast && <div className="toast glass">{toast}</div>}
    </div>
  );
}
