import { getMove } from '../data/moves';
import { TYPE_COLORS } from '../data/types';
import { useBattle } from '../store/battleStore';
import { useMenuKeys } from './useMenuKeys';

function MoveRow({ id, extra }: { id: string; extra?: string }) {
  const mv = getMove(id);
  return (
    <>
      <span className="type-chip" style={{ background: TYPE_COLORS[mv.type] }}>
        {mv.type}
      </span>
      <span className="ml-name">{mv.name}</span>
      <span className="ml-meta">
        {mv.category} · {mv.power > 0 ? `PWR ${mv.power}` : '—'} · ACC {mv.accuracy}
        {extra}
      </span>
    </>
  );
}

export function MoveLearnModal({ moveId }: { moveId: string }) {
  const player = useBattle((s) => s.player)!;
  const answer = useBattle((s) => s.answerLearn);
  const options = [...player.moves.map((m, i) => ({ label: m.id, i })), { label: 'skip', i: -1 }];
  const pick = (k: number) => answer(options[k].i === -1 ? null : options[k].i);
  const [focus, setFocus] = useMenuKeys({ count: options.length, onSelect: pick, onBack: () => answer(null) });
  const nm = getMove(moveId);
  return (
    <div className="modal-backdrop">
      <div className="modal glass">
        <h2>Learn a new move?</h2>
        <div className="ml-new" style={{ borderColor: TYPE_COLORS[nm.type] }}>
          <MoveRow id={moveId} />
          <p className="ml-desc">{nm.desc}</p>
        </div>
        <p className="modal-sub">Choose a move to forget:</p>
        <div className="ml-list">
          {player.moves.map((m, k) => (
            <button key={m.id} className={`ml-row ${focus === k ? 'focused' : ''}`} onMouseEnter={() => setFocus(k)} onClick={() => pick(k)}>
              <MoveRow id={m.id} />
            </button>
          ))}
          <button className={`ml-row skip ${focus === options.length - 1 ? 'focused' : ''}`} onMouseEnter={() => setFocus(options.length - 1)} onClick={() => pick(options.length - 1)}>
            Don't learn {nm.name}
          </button>
        </div>
      </div>
    </div>
  );
}
