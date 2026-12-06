import { useEffect, useState } from 'react';
import { getMove } from '../data/moves';
import { getSpecies } from '../data/species';
import { TYPE_COLORS, typeMultiplier } from '../data/types';
import { advanceMessage, useBattle } from '../store/battleStore';
import { useParty } from '../store/partyStore';
import { cancelEvolution } from '../scene/EvolutionCutscene';
import { sfx } from '../audio/soundEngine';
import { Typewriter } from './Typewriter';
import { useMenuKeys } from './useMenuKeys';
import { MoveLearnModal } from './MoveLearnModal';
import { StatGrowthModal } from './StatGrowthModal';
import { Nameplate } from './Nameplate';

const CAT_ICON = { physical: '⚔', special: '✦', status: '◎' } as const;

function effHint(mult: number) {
  if (mult === 0) return { label: 'No effect', cls: 'none' };
  if (mult >= 2) return { label: mult >= 4 ? 'Super ×4' : 'Super', cls: 'super' };
  if (mult < 1) return { label: 'Weak', cls: 'weak' };
  return null;
}

function FightMenu({ onBack }: { onBack: () => void }) {
  const player = useBattle((s) => s.player)!;
  const enemy = useBattle((s) => s.enemy)!;
  const choose = useBattle((s) => s.choose);
  const moves = player.moves;
  const select = (i: number) => {
    if (i >= moves.length) return;
    if (moves[i].pp <= 0 && moves.some((m) => m.pp > 0)) {
      sfx.back();
      return;
    }
    choose({ kind: 'move', index: i });
  };
  const [focus, setFocus] = useMenuKeys({ count: moves.length, cols: 2, onSelect: select, onBack });
  const enemyTypes = getSpecies(enemy.speciesId).types;
  return (
    <div className="fight-menu">
      {moves.map((slot, i) => {
        const mv = getMove(slot.id);
        const hint = mv.category !== 'status' ? effHint(typeMultiplier(mv.type, enemyTypes)) : null;
        return (
          <button
            key={slot.id}
            className={`move-btn ${focus === i ? 'focused' : ''} ${slot.pp <= 0 ? 'empty' : ''}`}
            style={{ '--type': TYPE_COLORS[mv.type] } as React.CSSProperties}
            onMouseEnter={() => setFocus(i)}
            onClick={() => select(i)}
            title={mv.desc}
          >
            <div className="move-name">{mv.name}</div>
            <div className="move-meta">
              <span className="type-chip" style={{ background: TYPE_COLORS[mv.type] }}>
                {mv.type}
              </span>
              <span className="cat" title={mv.category}>
                {CAT_ICON[mv.category]}
              </span>
              {mv.power > 0 && <span className="pow">PWR {mv.power}</span>}
              <span className="pp">
                PP {slot.pp}/{mv.pp}
              </span>
            </div>
            {hint && <div className={`eff-hint ${hint.cls}`}>{hint.label}</div>}
          </button>
        );
      })}
      <button className="back-btn" onClick={onBack}>
        ◀ Back <kbd>X</kbd>
      </button>
    </div>
  );
}

function RootMenu({ onFight }: { onFight: () => void }) {
  const choose = useBattle((s) => s.choose);
  const wild = useBattle((s) => s.wild);
  const player = useBattle((s) => s.player)!;
  const potions = useParty((s) => s.potions);
  const canHeal = potions > 0 && player.hp < player.stats.hp;
  const items = [
    { label: 'FIGHT', cls: 'fight', act: onFight },
    {
      label: `TONIC ×${potions}`,
      cls: `bag ${canHeal ? '' : 'disabled'}`,
      act: () => (canHeal ? choose({ kind: 'item', item: 'potion' }) : sfx.back()),
    },
    { label: wild ? 'RUN' : 'RUN', cls: `run ${wild ? '' : 'disabled'}`, act: () => choose({ kind: 'run' }) },
  ];
  const [focus, setFocus] = useMenuKeys({ count: items.length, cols: 1, onSelect: (i) => items[i].act() });
  return (
    <div className="root-menu">
      {items.map((it, i) => (
        <button key={it.label} className={`cmd-btn ${it.cls} ${focus === i ? 'focused' : ''}`} onMouseEnter={() => setFocus(i)} onClick={it.act}>
          {it.label}
        </button>
      ))}
    </div>
  );
}

function CommandPanel() {
  const [mode, setMode] = useState<'root' | 'fight'>('root');
  const phase = useBattle((s) => s.phase);
  useEffect(() => {
    if (phase !== 'select') setMode('root');
  }, [phase]);
  if (phase !== 'select') return null;
  return (
    <div className="command-panel glass">
      {mode === 'root' ? (
        <RootMenu
          onFight={() => {
            sfx.select();
            setMode('fight');
          }}
        />
      ) : (
        <FightMenu
          onBack={() => {
            sfx.back();
            setMode('root');
          }}
        />
      )}
    </div>
  );
}

function StageBanner() {
  const stage = useBattle((s) => s.stage);
  const idx = useBattle((s) => s.enemyIndex);
  const count = useBattle((s) => s.enemyCount);
  const source = useBattle((s) => s.source);
  const mode = useBattle((s) => s.mode);
  if (!stage) return null;
  const label =
    source === 'gauntlet' ? `Battle ${stage.id} · ${stage.title}` : mode === 'sim' ? 'Simulation' : mode === 'dummy' ? 'Target practice' : stage.kind === 'wild' ? `Wild · ${stage.title}` : stage.title;
  return (
    <div className={`stage-banner glass ${stage.kind}`}>
      <div className="sb-title">
        {label}
      </div>
      {stage.trainer && stage.trainer !== label && <div className="sb-trainer">{stage.trainer}</div>}
      {count > 1 && (
        <div className="sb-pips">
          {Array.from({ length: count }, (_, i) => (
            <span key={i} className={`pip ${i < idx ? 'down' : ''}`} />
          ))}
        </div>
      )}
    </div>
  );
}

export function BattleHUD() {
  const message = useBattle((s) => s.message);
  const messageId = useBattle((s) => s.messageId);
  const phase = useBattle((s) => s.phase);
  const learn = useBattle((s) => s.learn);
  const growth = useBattle((s) => s.statGrowth);
  const leave = useBattle((s) => s.leave);
  const playerOut = useBattle((s) => s.fainted.player);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const p = useBattle.getState().phase;
      if (p === 'evolve' && ['Escape', 'x', 'X', 'b', 'B', 'Backspace'].includes(e.key)) {
        cancelEvolution();
        return;
      }
      if ((p === 'busy' || p === 'intro' || p === 'evolve') && ['Enter', 'z', 'Z', ' '].includes(e.key)) {
        e.preventDefault();
        advanceMessage();
      }
      if ((p === 'won' || p === 'lost') && ['Enter', 'z', 'Z', ' '].includes(e.key)) {
        e.preventDefault();
        leave();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [leave]);

  return (
    <div className="battle-hud">
      <StageBanner />
      {phase !== 'evolve' && !playerOut && (
        <div className="player-dock">
          <Nameplate side="player" />
        </div>
      )}
      <div className="bottom-bar">
        <div className="message-box glass" onClick={() => advanceMessage()}>
          <Typewriter text={message} id={messageId} />
          {(phase === 'busy' || phase === 'intro') && <span className="advance-caret">▼</span>}
        </div>
        <CommandPanel />
        {phase === 'evolve' && !growth && (
          <div className="command-panel glass evo-panel">
            <button className="cmd-btn run" onClick={() => cancelEvolution()}>
              STOP <kbd>B</kbd>
            </button>
          </div>
        )}
        {(phase === 'won' || phase === 'lost') && (
          <div className="command-panel glass">
            <button className="cmd-btn fight focused" onClick={leave}>
              {phase === 'won' ? 'CONTINUE ▶' : 'BACK TO HUB'}
            </button>
          </div>
        )}
      </div>
      {learn && <MoveLearnModal moveId={learn.moveId} />}
      {growth && <StatGrowthModal growth={growth} />}
    </div>
  );
}
