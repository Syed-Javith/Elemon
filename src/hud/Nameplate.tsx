import { useEffect, useRef, useState } from 'react';
import { getSpecies } from '../data/species';
import { TYPE_COLORS } from '../data/types';
import { xpForLevel } from '../engine/stats';
import type { Side } from '../engine/turn';
import { useBattle } from '../store/battleStore';

export function hpColor(ratio: number) {
  return ratio > 0.5 ? 'var(--hp-green)' : ratio > 0.2 ? 'var(--hp-yellow)' : 'var(--hp-red)';
}

/** Smoothly counts toward `value`. */
export function useAnimatedNumber(value: number, ms = 700) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = () => {
      const p = Math.min(1, (performance.now() - start) / ms);
      const v = Math.round(a + (value - a) * p);
      setShown(v);
      from.current = v;
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return shown;
}

const STATUS_LABEL = { burn: 'BRN', poison: 'PSN', paralyze: 'PAR' } as const;

export function XpBar({ level, xp }: { level: number; xp: number }) {
  const lo = xpForLevel(level);
  const hi = xpForLevel(level + 1);
  const ratio = Math.max(0, Math.min(1, (xp - lo) / Math.max(1, hi - lo)));
  const prev = useRef(ratio);
  const snapping = ratio < prev.current - 0.001;
  prev.current = ratio;
  return (
    <div className="xpbar">
      <span>EXP</span>
      <div className="xptrack">
        <div className="xpfill" style={{ width: `${ratio * 100}%`, transition: snapping ? 'none' : undefined }} />
      </div>
    </div>
  );
}

export function Nameplate({ side }: { side: Side }) {
  const mon = useBattle((s) => (side === 'player' ? s.player : s.enemy));
  const hp = useAnimatedNumber(mon?.hp ?? 0);
  if (!mon) return null;
  const sp = getSpecies(mon.speciesId);
  const ratio = mon.hp / mon.stats.hp;
  return (
    <div className={`nameplate glass ${side}`}>
      <div className="np-top">
        <span className="np-name">{sp.name.toUpperCase()}</span>
        {mon.status && <span className={`status-badge ${mon.status}`}>{STATUS_LABEL[mon.status]}</span>}
        <span className="np-level">Lv{mon.level}</span>
      </div>
      <div className="np-types">
        {sp.types.map((t) => (
          <span key={t} className="type-chip" style={{ background: TYPE_COLORS[t] }}>
            {t}
          </span>
        ))}
      </div>
      <div className="hpbar">
        <span>HP</span>
        <div className="hptrack">
          <div className="hpfill" style={{ width: `${Math.max(0, ratio) * 100}%`, background: hpColor(ratio) }} />
        </div>
      </div>
      {side === 'player' && (
        <>
          <div className="np-hpnum">
            {hp} / {mon.stats.hp}
          </div>
          <XpBar level={mon.level} xp={mon.xp} />
        </>
      )}
    </div>
  );
}
