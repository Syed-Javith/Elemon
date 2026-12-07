// World map: the eight regions (open, locked with live requirement checks, travel between open regions) and
// the local map of the current region with discovered / undiscovered places, the player marker, completion and
// fast travel.
import { useState } from 'react';
import { sfx } from '../../audio/soundEngine';
import { getSpecies } from '../../data/species';
import { useExplore } from '../../store/exploreStore';
import { explorationProgress, useWorld } from '../../store/worldStore';
import { fastTravel, progressView, travelToRegion } from '../../world/actions';
import { interiorOf, layoutFor, regionLayout } from '../../world/areas';
import { regionCleared, regionPlayable, regionUnlocked, requirementChecks } from '../../world/progress';
import { REGIONS } from '../../world/regions';
import type { LocationDef } from '../../world/types';
import { player } from '../../world/scene/runtime';

const ICON: Record<LocationDef['kind'], string> = {
  village: '🏘️', training: '🏋️', habitat: '🌾', landmark: '📍', hidden: '✨', cave: '🕳️', exit: '⛰️', trainer: '⚔️', arena: '🏟️',
};

function RegionsView() {
  const current = useWorld((s) => s.region);
  const discovered = useWorld((s) => s.discovered);
  const visited = useWorld((s) => s.visitedRegions);
  useWorld((s) => s.defeatedTrainers); // re-render on progress
  const [sel, setSel] = useState<string>(useExplore.getState().mapFocus ?? current);
  const r = REGIONS.find((x) => x.id === sel) ?? REGIONS[0];
  const p = progressView();
  const checks = requirementChecks(r, p);
  const unlocked = regionUnlocked(r.id, p);
  const open = unlocked && regionPlayable(r.id);
  const status = (id: (typeof REGIONS)[number]['id']) => (regionUnlocked(id, p) && regionPlayable(id) ? 'open' : 'locked');
  return (
    <div className="map-regions">
      <div className="map-canvas world">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="map-routes">
          {REGIONS.slice(1).map((x) => (
            <line key={x.id} x1={REGIONS[0].map[0]} y1={REGIONS[0].map[1]} x2={x.map[0]} y2={x.map[1]} />
          ))}
        </svg>
        {REGIONS.map((x) => (
          <button
            key={x.id}
            className={`region-node ${status(x.id)} ${x.id === current ? 'current' : ''} ${x.id === sel ? 'sel' : ''}`}
            style={{ left: `${x.map[0]}%`, top: `${x.map[1]}%`, '--rc': x.color } as React.CSSProperties}
            onClick={() => {
              sfx.blip();
              setSel(x.id);
            }}
          >
            <span className="rn-icon">{x.icon}</span>
            <span className="rn-name">{x.name}</span>
            {status(x.id) === 'locked' && <span className="rn-lock">🔒</span>}
            {regionCleared(x.id, p) && <span className="rn-lock">🏅</span>}
            {x.id === current && <span className="rn-here">You are here</span>}
          </button>
        ))}
      </div>
      <div className="map-side">
        <h3>
          {r.icon} {r.name}
        </h3>
        <div className="muted">{r.tagline}</div>
        <p>{r.description}</p>
        <div className="ms-label">Notable places</div>
        <div className="chips">{r.features.map((f) => <span key={f} className="chip">{f}</span>)}</div>
        <div className="ms-label">Creatures sighted</div>
        <div className="chips">{r.creatures.map((c, i) => <span key={c + i} className="chip">{c === '?' ? '???' : getSpecies(c).name}</span>)}</div>
        {open ? (
          <>
            <div className="ms-status ok">
              Open · {Math.round(explorationProgress(discovered, r.id) * 100)}% explored{regionCleared(r.id, p) ? ' · 🏅 cleared' : ''}
            </div>
            {r.id !== current && (
              <button className="cmd-btn fight" onClick={() => travelToRegion(r.id)}>
                {visited.includes(r.id) ? 'Travel here' : 'Set out for ' + r.name}
              </button>
            )}
          </>
        ) : (
          <>
            <div className="ms-status locked">{unlocked ? 'Unlocked · road still being cleared' : 'Locked'}</div>
            {r.unlock && (
              <>
                <div className="ms-label">Unlock requirement</div>
                <div>{r.unlock.text}</div>
                <ul className="req-list">
                  {checks.map((c) => (
                    <li key={c.text} className={c.ok ? 'ok' : ''}>
                      {c.ok ? '✔' : '✖'} {c.text}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {unlocked && <div className="muted small">This region opens in a coming update.</div>}
          </>
        )}
      </div>
    </div>
  );
}

const path = (pts: [number, number][]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join(' ');

function LocalView() {
  const discovered = useWorld((s) => s.discovered);
  const area = useWorld((s) => s.area);
  const L = layoutFor(area);
  const S = L.size;
  const [sel, setSel] = useState<string | null>(null);
  const loc = L.locations.find((l) => l.id === sel);
  const visible = L.locations.filter((l) => !l.hidden || discovered.includes(l.id));
  const hiddenLeft = L.locations.filter((l) => l.hidden && !discovered.includes(l.id)).length;
  // indoors, show the marker at the building's door
  const inside = interiorOf(area);
  const door = inside ? L.buildings.find((b) => b.enter === area) : undefined;
  const px = inside ? (door?.pos[0] ?? inside.exitTo[0]) : player.x, pz = inside ? (door?.pos[1] ?? inside.exitTo[1]) : player.z;
  const canTravel = loc && discovered.includes(loc.id);
  const g = L.biome.ground;
  const progress = explorationProgress(discovered, L.region);
  return (
    <div className="map-regions">
      <div className="map-canvas local">
        <svg viewBox={`${-S} ${-S} ${S * 2} ${S * 2}`} className="local-svg">
          <rect x={-S} y={-S} width={S * 2} height={S * 2} fill={g.base} />
          {L.forest.map((f, i) => (
            <circle key={i} cx={f.center[0]} cy={f.center[1]} r={f.radius * 0.85} fill={g.forest} opacity={0.75} />
          ))}
          {L.hills.map((h, i) => (
            <circle key={i} cx={h.center[0]} cy={h.center[1]} r={h.radius * 0.7} fill={g.dry} opacity={0.5} />
          ))}
          <rect x={-S} y={-S} width={S * 2} height={S * 2} fill="none" stroke={g.rock} strokeWidth={10} />
          {L.biome.liquid.kind !== 'none' && L.river.points.length > 1 && (
            <path d={path(L.river.points)} stroke={L.biome.liquid.color} strokeWidth={L.river.width} fill="none" strokeLinecap="round" />
          )}
          {L.biome.liquid.kind !== 'none' && L.ponds.map((p, i) => <circle key={i} cx={p.center[0]} cy={p.center[1]} r={p.radius} fill={L.biome.liquid.color} />)}
          {L.paths.map((p, i) => (
            <path key={i} d={path(p.points)} stroke={g.path} strokeWidth={p.width} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          ))}
          {L.buildings.map((b) => (
            <rect key={b.id} x={b.pos[0] - b.size[0] / 2} y={b.pos[1] - b.size[2] / 2} width={b.size[0]} height={b.size[2]} fill={b.roof} transform={`rotate(${(-b.rot * 180) / Math.PI} ${b.pos[0]} ${b.pos[1]})`} />
          ))}
          {L.habitats.filter((h) => discovered.includes(h.id) || !L.locations.find((l) => l.id === h.id)?.hidden).map((h) => (
            <circle key={h.id} cx={h.center[0]} cy={h.center[1]} r={h.radius} fill="none" stroke="#ffe07a" strokeWidth={0.8} strokeDasharray="2 2" />
          ))}
          <g transform={`translate(${px} ${pz}) rotate(${(-player.facing * 180) / Math.PI})`}>
            <circle r={3.2} fill="#fff" stroke="#e8463a" strokeWidth={1.2} />
            <path d="M0,5 L-2.4,0 L2.4,0 Z" fill="#e8463a" />
          </g>
        </svg>
        {visible.map((l) => {
          const known = discovered.includes(l.id);
          return (
            <button
              key={l.id}
              className={`loc-pin ${known ? 'known' : 'unknown'} ${sel === l.id ? 'sel' : ''}`}
              style={{ left: `${((l.pos[0] + S) / (2 * S)) * 100}%`, top: `${((l.pos[1] + S) / (2 * S)) * 100}%` }}
              onClick={() => {
                sfx.blip();
                setSel(l.id);
              }}
              title={known ? l.name : 'Undiscovered'}
            >
              {known ? ICON[l.kind] : '?'}
              {known && <span className="lp-name">{l.name}</span>}
            </button>
          );
        })}
      </div>
      <div className="map-side">
        <h3>
          {L.icon} {L.name}
        </h3>
        <div className="progress">
          <div style={{ width: `${progress * 100}%` }} />
        </div>
        <div className="muted">
          {Math.round(progress * 100)}% explored · {discovered.filter((d) => L.locations.some((l) => l.id === d)).length}/{L.locations.length} places
          {hiddenLeft > 0 && ` · ${hiddenLeft} hidden spot${hiddenLeft > 1 ? 's' : ''} remain`}
        </div>
        {loc ? (
          <>
            <div className="ms-label">{discovered.includes(loc.id) ? ICON[loc.kind] + ' ' + loc.kind : 'Undiscovered'}</div>
            <h3>{discovered.includes(loc.id) ? loc.name : '???'}</h3>
            <p>{discovered.includes(loc.id) ? loc.blurb : 'Explore to reveal this place.'}</p>
            {canTravel && (
              <button className="cmd-btn fight" onClick={() => fastTravel(loc.id)}>
                Fast travel
              </button>
            )}
          </>
        ) : (
          <p className="muted">Select a place to see details. Discovered places can be fast-travelled to.</p>
        )}
        <div className="legend">
          <span>🏘️ village</span> <span>🌾 habitat</span> <span>📍 landmark</span> <span>✨ hidden</span> <span className="dash">◌ wild creatures</span>
        </div>
      </div>
    </div>
  );
}

export function WorldMap() {
  const [tab, setTab] = useState<'local' | 'world'>(useExplore.getState().mapFocus ? 'world' : 'local');
  const area = useWorld((s) => s.area);
  const close = () => useExplore.getState().openPanel(null);
  const name = (regionLayout(layoutFor(area).region) ?? layoutFor(area)).name;
  return (
    <div className="world-panel glass map-panel">
      <div className="wp-head">
        <div className="tabs">
          <button className={tab === 'local' ? 'on' : ''} onClick={() => setTab('local')}>
            {name}
          </button>
          <button className={tab === 'world' ? 'on' : ''} onClick={() => setTab('world')}>
            World
          </button>
        </div>
        <button className="wp-close" onClick={close}>
          ✕ <kbd>Esc</kbd>
        </button>
      </div>
      {tab === 'local' ? <LocalView /> : <RegionsView />}
    </div>
  );
}
