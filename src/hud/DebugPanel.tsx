import { GAUNTLET } from '../engine/gauntlet';
import { useGame } from '../store/gameStore';
import { useParty } from '../store/partyStore';

/** Shown with ?debug in the URL: jump levels / gauntlet stages for testing evolutions and the Champion. */
export function DebugPanel() {
  const debug = useGame((s) => s.debug);
  const screen = useGame((s) => s.screen);
  const stage = useParty((s) => s.stage);
  const mon = useParty((s) => s.mon);
  const p = useParty.getState();
  if (!debug || !mon || screen !== 'hub') return null;
  return (
    <div className="debug-panel glass">
      <b>DEBUG</b>
      <button onClick={() => p.debugLevels(1)}>+1 Lv</button>
      <button onClick={() => p.debugLevels(5)}>+5 Lv</button>
      <button onClick={() => p.debugLevels(10)}>+10 Lv</button>
      <button onClick={() => p.heal()}>Heal</button>
      <button onClick={() => useParty.setState({ potions: p.potions + 5 })}>+5 Tonics</button>
      <label>
        Stage
        <select value={stage} onChange={(e) => p.debugStage(Number(e.target.value))}>
          {GAUNTLET.map((g, i) => (
            <option key={g.id} value={i}>
              {g.id}. {g.trainer ?? g.title}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
