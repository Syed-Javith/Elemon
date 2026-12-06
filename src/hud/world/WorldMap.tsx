// World map: the eight regions (current, locked with requirements, future destinations) and the local map of
// Verdant Meadow with discovered / undiscovered places, the player marker, completion and fast travel.
import { useState } from 'react';
import { sfx } from '../../audio/soundEngine';
import { getSpecies } from '../../data/species';
import { useExplore } from '../../store/exploreStore';
import { useParty } from '../../store/partyStore';
import { explorationProgress, useWorld } from '../../store/worldStore';
import { fastTravel } from '../../world/actions';
import { MEADOW } from '../../world/meadow';
import { REGIONS } from '../../world/regions';
import type { LocationDef, RegionDef } from '../../world/types';
import { player } from '../../world/scene/runtime';

const ICON: Record<LocationDef['kind'], string> = {
  village: '🏘️', training: '🏋️', habitat: '🌾', landmark: '📍', hidden: '✨', cave: '🕳️', exit: '⛰️', trainer: '⚔️', arena: '🏟️',
};

function requirementChecks(r: RegionDef) {
  const u = r.unlock;
  if (!u) return [];
  const lv = useParty.getState().mon?.level ?? 0;
  const w = useWorld.getState();
  const out: { text: string; ok: boolean }[] = [];
  if (u.minLevel) out.push({ text: `Partner Lv ${u.minLevel} (now ${lv})`, ok: lv >= u.minLevel });
  for (const t of u.trainers ?? []) out.push({ text: `Defeat ${MEADOW.npcs.find((n) => n.id === t)?.name ?? t}`, ok: w.defeatedTrainers.includes(t) });
  for (const q of u.quests ?? []) out.push({ text: `Complete quest ${q}`, ok: !!w.quests[q]?.done });
  if (u.region) out.push({ text: `Clear ${REGIONS.find((x) => x.id === u.region)?.name}`, ok: false });
  return out;
}

function RegionsView() {
  const current = useWorld((s) => s.region);
  const [sel, setSel] = useState<string>(useExplore.getState().mapFocus ?? current);
  const r = REGIONS.find((x) => x.id === sel) ?? REGIONS[0];
  const checks = requirementChecks(r);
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
            className={`region-node ${x.playable ? 'open' : 'locked'} ${x.id === current ? 'current' : ''} ${x.id === sel ? 'sel' : ''}`}
            style={{ left: `${x.map[0]}%`, top: `${x.map[1]}%`, '--rc': x.color } as React.CSSProperties}
            onClick={() => {
              sfx.blip();
              setSel(x.id);
            }}
          >
            <span className="rn-icon">{x.icon}</span>
            <span className="rn-name">{x.name}</span>
            {!x.playable && <span className="rn-lock">🔒</span>}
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
        <div className="chips">{r.creatures.map((c) => <span key={c} className="chip">{c === '?' ? '???' : getSpecies(c).name}</span>)}</div>
        {r.playable ? (
          <div className="ms-status ok">
            Open · {Math.round(explorationProgress(useWorld.getState().discovered) * 100)}% explored
          </div>
        ) : (
          <>
            <div className="ms-status locked">Locked · future destination</div>
            <div className="ms-label">Unlock requirement</div>
            <div>{r.unlock?.text}</div>
            <ul className="req-list">
              {checks.map((c) => (
                <li key={c.text} className={c.ok ? 'ok' : ''}>
                  {c.ok ? '✔' : '✖'} {c.text}
                </li>
              ))}
            </ul>
            <div className="muted small">This region opens in a future update.</div>
          </>
        )}
      </div>
    </div>
  );
}

const S = MEADOW.size;
const path = (pts: [number, number][]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join(' ');

function MeadowView() {
  const discovered = useWorld((s) => s.discovered);
  const area = useWorld((s) => s.area);
  const [sel, setSel] = useState<string | null>(null);
  const loc = MEADOW.locations.find((l) => l.id === sel);
  const visible = MEADOW.locations.filter((l) => !l.hidden || discovered.includes(l.id));
  const hiddenLeft = MEADOW.locations.filter((l) => l.hidden && !discovered.includes(l.id)).length;
  const px = area === 'training' ? 16.5 : player.x, pz = area === 'training' ? 6 : player.z;
  const canTravel = loc && discovered.includes(loc.id);
  return (
    <div className="map-regions">
      <div className="map-canvas local">
        <svg viewBox={`${-S} ${-S} ${S * 2} ${S * 2}`} className="local-svg">
          <rect x={-S} y={-S} width={S * 2} height={S * 2} fill="#7fbf5a" />
          {MEADOW.forest.map((f, i) => (
            <circle key={i} cx={f.center[0]} cy={f.center[1]} r={f.radius * 0.85} fill="#4f8f3e" opacity={0.75} />
          ))}
          {MEADOW.hills.map((h, i) => (
            <circle key={i} cx={h.center[0]} cy={h.center[1]} r={h.radius * 0.7} fill="#a8b870" opacity={0.5} />
          ))}
          <rect x={-S} y={-S} width={S * 2} height={S * 2} fill="none" stroke="#8a8a7a" strokeWidth={10} />
          <path d={path(MEADOW.river.points)} stroke="#4aa8e0" strokeWidth={MEADOW.river.width} fill="none" strokeLinecap="round" />
          {MEADOW.ponds.map((p, i) => (
            <circle key={i} cx={p.center[0]} cy={p.center[1]} r={p.radius} fill="#4aa8e0" />
          ))}
          {MEADOW.paths.map((p, i) => (
            <path key={i} d={path(p.points)} stroke="#e8d0a0" strokeWidth={p.width} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          ))}
          {MEADOW.buildings.map((b) => (
            <rect key={b.id} x={b.pos[0] - b.size[0] / 2} y={b.pos[1] - b.size[2] / 2} width={b.size[0]} height={b.size[2]} fill={b.roof} transform={`rotate(${(-b.rot * 180) / Math.PI} ${b.pos[0]} ${b.pos[1]})`} />
          ))}
          {MEADOW.habitats.filter((h) => discovered.includes(h.id) || !MEADOW.locations.find((l) => l.id === h.id)?.hidden).map((h) => (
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
        <h3>🌿 Verdant Meadow</h3>
        <div className="progress">
          <div style={{ width: `${explorationProgress(discovered) * 100}%` }} />
        </div>
        <div className="muted">
          {Math.round(explorationProgress(discovered) * 100)}% explored · {discovered.filter((d) => MEADOW.locations.some((l) => l.id === d)).length}/{MEADOW.locations.length} places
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
  const close = () => useExplore.getState().openPanel(null);
  return (
    <div className="world-panel glass map-panel">
      <div className="wp-head">
        <div className="tabs">
          <button className={tab === 'local' ? 'on' : ''} onClick={() => setTab('local')}>
            Verdant Meadow
          </button>
          <button className={tab === 'world' ? 'on' : ''} onClick={() => setTab('world')}>
            World
          </button>
        </div>
        <button className="wp-close" onClick={close}>
          ✕ <kbd>Esc</kbd>
        </button>
      </div>
      {tab === 'local' ? <MeadowView /> : <RegionsView />}
    </div>
  );
}
