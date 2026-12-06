import { useEffect } from 'react';
import { getSpecies } from '../data/species';
import { TYPE_COLORS } from '../data/types';
import { useBattle, type StatGrowth } from '../store/battleStore';

const LABELS: [keyof StatGrowth['before'], string][] = [
  ['hp', 'HP'],
  ['atk', 'Attack'],
  ['def', 'Defense'],
  ['spa', 'Sp. Atk'],
  ['spd', 'Sp. Def'],
  ['spe', 'Speed'],
];

export function StatGrowthModal({ growth }: { growth: StatGrowth }) {
  const close = useBattle((s) => s.closeStatGrowth);
  const from = getSpecies(growth.from);
  const to = getSpecies(growth.to);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['Enter', 'z', 'Z', ' ', 'Escape'].includes(e.key)) {
        e.preventDefault();
        close();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);
  const max = Math.max(...LABELS.map(([k]) => growth.after[k]));
  return (
    <div className="modal-backdrop">
      <div className="modal glass growth">
        <h2>
          {from.name} <span className="arrow">➜</span> {to.name}
        </h2>
        <div className="np-types center">
          {to.types.map((t) => (
            <span key={t} className="type-chip" style={{ background: TYPE_COLORS[t] }}>
              {t}
            </span>
          ))}
          {to.types.length > from.types.length && <span className="new-type">New type!</span>}
        </div>
        <p className="modal-sub">{to.dex}</p>
        <div className="growth-table">
          {LABELS.map(([k, label], i) => {
            const b = growth.before[k];
            const a = growth.after[k];
            return (
              <div className="growth-row" key={k} style={{ animationDelay: `${i * 90}ms` }}>
                <span className="gl">{label}</span>
                <div className="gbar">
                  <div className="gbar-before" style={{ width: `${(b / max) * 100}%` }} />
                  <div className="gbar-after" style={{ width: `${(a / max) * 100}%`, animationDelay: `${300 + i * 90}ms` }} />
                </div>
                <span className="gv">
                  {b} → <b>{a}</b> <em>+{a - b}</em>
                </span>
              </div>
            );
          })}
        </div>
        <button className="cmd-btn fight focused" onClick={close}>
          OK <kbd>Z</kbd>
        </button>
      </div>
    </div>
  );
}
