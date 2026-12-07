import { describe, expect, it } from 'vitest';
import { getSpecies } from '../data/species';
import { BIOMES } from '../world/biomes';
import { areaName, findNpc, INTERIORS, interiorOf, LAYOUTS, layoutFor, npcsIn, outdoorLayout, regionLayout, regionOfArea } from '../world/areas';
import { collisionFor } from '../world/collision';
import { canTravel, regionCleared, regionTrainers, regionUnlocked, requirementChecks, type ProgressView } from '../world/progress';
import { getRegion, REGIONS } from '../world/regions';
import { groundFor } from '../world/terrain';
import { migrateWorldSave, useWorld } from '../store/worldStore';

const fresh = (over: Partial<ProgressView> = {}): ProgressView => ({ level: 5, defeatedTrainers: [], quests: {}, ...over });

describe('area registry', () => {
  it('has a layout for every playable region and unique area ids', () => {
    for (const r of REGIONS.filter((x) => x.playable)) expect(regionLayout(r.id), r.id).toBeTruthy();
    const ids = [...LAYOUTS.map((l) => l.area), ...INTERIORS.map((i) => i.id)];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('resolves areas, interiors and names', () => {
    expect(outdoorLayout('meadow')?.region).toBe('verdant-meadow');
    expect(interiorOf('training')?.parent).toBe('meadow');
    expect(layoutFor('training').region).toBe('verdant-meadow');
    expect(regionOfArea('training')).toBe('verdant-meadow');
    expect(areaName('training')).toBe('Training Center');
    expect(npcsIn('training').every((n) => n.area === 'training')).toBe(true);
    expect(findNpc('hiker-brom')?.team).toBeTruthy();
  });

  it('every interior opens onto a real outdoor area with a building door and an exit', () => {
    for (const i of INTERIORS) {
      const L = outdoorLayout(i.parent)!;
      expect(L, i.id).toBeTruthy();
      expect(L.buildings.some((b) => b.enter === i.id), `${i.id} door`).toBe(true);
      expect(L.interactables.some((x) => x.area === i.id && x.action === `exit:${i.id}`), `${i.id} exit`).toBe(true);
      expect(collisionFor(i.id).blocked(i.entry[0], i.entry[1], 0.38), `${i.id} entry`).toBe(false);
      expect(collisionFor(i.parent).blocked(i.exitTo[0], i.exitTo[1], 0.38), `${i.id} exitTo`).toBe(false);
    }
  });
});

describe('every playable layout', () => {
  for (const L of LAYOUTS) {
    describe(L.name, () => {
      const G = groundFor(L);
      const col = collisionFor(L.area);

      it('uses a registered biome and known creatures', () => {
        expect(BIOMES[L.biome.id]).toBe(L.biome);
        for (const h of L.habitats) for (const e of h.table) expect(() => getSpecies(e.species), e.species).not.toThrow();
        for (const n of L.npcs) for (const m of n.team?.party ?? []) expect(() => getSpecies(m.species), m.species).not.toThrow();
      });

      it('has spawn and arrival points on open, dry ground', () => {
        const pts = [L.spawn, ...Object.values(L.arrivals).map((a) => a.pos)];
        for (const p of pts) {
          expect(col.blocked(p[0], p[1], 0.38), `${p}`).toBe(false);
          expect(G.water(p[0], p[1]), `${p}`).toBe(false);
        }
      });

      it('keeps outdoor NPCs and interactables reachable', () => {
        for (const n of L.npcs.filter((x) => x.area === L.area)) expect(col.blocked(n.pos[0], n.pos[1], 0.05), n.id).toBe(false);
        for (const it of L.interactables.filter((x) => x.area === L.area)) {
          let open = false;
          for (let a = 0; a < 16 && !open; a++)
            for (const k of [0.5, 0.7, 0.9]) {
              const x = it.pos[0] + Math.cos((a / 16) * Math.PI * 2) * it.radius * k, z = it.pos[1] + Math.sin((a / 16) * Math.PI * 2) * it.radius * k;
              if (!col.blocked(x, z, 0.38)) open = true;
            }
          expect(open, it.id).toBe(true);
        }
      });

      it('has habitats that are registered locations', () => {
        const locs = new Set(L.locations.map((l) => l.id));
        for (const h of L.habitats) expect(locs.has(h.id), h.id).toBe(true);
      });
    });
  }
});

describe('region progression', () => {
  it('Verdant Meadow is always open', () => {
    expect(regionUnlocked('verdant-meadow', fresh())).toBe(true);
    expect(canTravel('verdant-meadow', fresh())).toBe(true);
  });

  it('checks level, trainers, quests and earlier regions', () => {
    const coast = getRegion('thunderstorm-coast');
    const p = fresh({ level: 15, defeatedTrainers: ['tamer-rowan', 'scout-tess'] });
    expect(requirementChecks(coast, p).filter((c) => !c.ok)).toHaveLength(1);
    expect(regionUnlocked('thunderstorm-coast', p)).toBe(false);
    expect(regionUnlocked('thunderstorm-coast', { ...p, defeatedTrainers: [...p.defeatedTrainers, 'hiker-brom'] })).toBe(true);
    expect(regionUnlocked('ancient-wildwood', fresh({ quests: { 'meadow-explorer': { done: true } } }))).toBe(true);
    expect(regionUnlocked('ember-highlands', fresh({ level: 11, defeatedTrainers: ['hiker-brom'] }))).toBe(false);
    expect(regionUnlocked('ember-highlands', fresh({ level: 12, defeatedTrainers: ['hiker-brom'] }))).toBe(true);
  });

  it('clears a region when every outdoor trainer there is beaten', () => {
    const ts = regionTrainers('verdant-meadow');
    expect(ts).toEqual(expect.arrayContaining(['tamer-rowan', 'scout-tess', 'hiker-brom']));
    expect(ts).not.toContain('master-kato'); // Training Center practice trainers don't count
    expect(regionCleared('verdant-meadow', fresh({ defeatedTrainers: ts.slice(1) }))).toBe(false);
    expect(regionCleared('verdant-meadow', fresh({ defeatedTrainers: ts }))).toBe(true);
    expect(regionCleared('shadowlands', fresh())).toBe(false);
  });

  it('a region requirement follows that region being cleared', () => {
    const frost = getRegion('frostfall-mountains');
    const c = requirementChecks(frost, fresh({ level: 20 })).find((x) => x.text.startsWith('Clear'));
    expect(c?.ok).toBe(regionCleared('ember-highlands', fresh()));
  });

  it('unbuilt regions cannot be travelled to even when unlocked', () => {
    for (const r of REGIONS.filter((x) => !x.playable)) expect(canTravel(r.id, fresh({ level: 99, defeatedTrainers: ['hiker-brom'] }))).toBe(false);
  });
});

describe('world store regions', () => {
  it('tracks the region and visited regions when changing area', () => {
    useWorld.getState().reset();
    useWorld.getState().setArea('training', [0, 4.5], Math.PI);
    expect(useWorld.getState().region).toBe('verdant-meadow');
    expect(useWorld.getState().visitedRegions).toEqual(['verdant-meadow']);
  });

  it('migrates a Phase 1 save without losing progress', () => {
    const old = { area: 'meadow', pos: [3, 4], facing: 1, discovered: ['brookhollow'], defeatedTrainers: ['tamer-rowan'], quests: { 'first-steps': { done: true } } };
    const s = migrateWorldSave(old, 1);
    expect(s.discovered).toEqual(['brookhollow']);
    expect(s.defeatedTrainers).toEqual(['tamer-rowan']);
    expect(s.visitedRegions).toEqual(['verdant-meadow']);
    expect(s.region).toBe('verdant-meadow');
  });
});
