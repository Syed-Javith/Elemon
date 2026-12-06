// Quest log: active quests with objective progress and rewards, then completed ones.
import { useExplore } from '../../store/exploreStore';
import { useWorld } from '../../store/worldStore';
import { objectiveCount, questAvailable, QUESTS, type QuestDef } from '../../world/quests';

function QuestCard({ q, done }: { q: QuestDef; done: boolean }) {
  const book = useWorld((s) => s.quests);
  return (
    <div className={`quest-card ${done ? 'done' : ''}`}>
      <div className="qc-head">
        <b>{q.title}</b>
        <span className="muted small">from {q.giver}</span>
      </div>
      <p>{q.desc}</p>
      {q.objectives.map((o) => {
        const n = objectiveCount(q, o, book), max = o.count ?? 1;
        return (
          <div key={o.id} className={`qt-obj ${n >= max ? 'done' : ''}`}>
            {n >= max ? '✔' : '○'} {o.text} {max > 1 && `(${n}/${max})`}
          </div>
        );
      })}
      <div className="qc-reward">Reward: {q.reward.text}</div>
    </div>
  );
}

export function QuestLog() {
  const book = useWorld((s) => s.quests);
  const active = QUESTS.filter((q) => questAvailable(q, book) && !book[q.id]?.done);
  const done = QUESTS.filter((q) => book[q.id]?.done);
  const locked = QUESTS.length - active.length - done.length;
  return (
    <div className="world-panel glass quest-panel">
      <div className="wp-head">
        <h2>Quest Log</h2>
        <button className="wp-close" onClick={() => useExplore.getState().openPanel(null)}>
          ✕ <kbd>Esc</kbd>
        </button>
      </div>
      <div className="wp-body">
        <div className="ms-label">Active ({active.length})</div>
        {active.length ? active.map((q) => <QuestCard key={q.id} q={q} done={false} />) : <p className="muted">No active quests. Talk to people around the meadow!</p>}
        {locked > 0 && <p className="muted small">{locked} more quest{locked > 1 ? 's' : ''} will unlock as you progress.</p>}
        {done.length > 0 && <div className="ms-label">Completed ({done.length})</div>}
        {done.map((q) => (
          <QuestCard key={q.id} q={q} done />
        ))}
      </div>
    </div>
  );
}
