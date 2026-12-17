// Registry of every loadable area: each region's outdoor layout and the interiors that open off it.
// Everything that used to import MEADOW directly asks here, so new regions plug in by being listed.
import { seasonalLayout } from '../season'; // season
import { MEADOW, TRAINING_INTERIOR } from './meadow';
import type { AreaId, InteriorDef, LocationDef, NpcDef, RegionId, RegionLayout } from './types';

export const LAYOUTS: RegionLayout[] = [MEADOW].map((l) => seasonalLayout(l)); // season
export const INTERIORS: InteriorDef[] = [TRAINING_INTERIOR];

const byArea = new Map<AreaId, RegionLayout>(LAYOUTS.map((l) => [l.area, l]));
const byRegion = new Map<RegionId, RegionLayout>(LAYOUTS.map((l) => [l.region, l]));
const interiors = new Map<AreaId, InteriorDef>(INTERIORS.map((i) => [i.id, i]));

export const isInterior = (area: AreaId) => interiors.has(area);
export const interiorOf = (area: AreaId) => interiors.get(area);
/** The outdoor layout loaded as `area`, if it is an outdoor area. */
export const outdoorLayout = (area: AreaId) => byArea.get(area);
/** The layout of a region, if it is built. */
export const regionLayout = (region: RegionId) => byRegion.get(region);

/** The layout an area belongs to: itself when outdoor, the parent region's when an interior. */
export function layoutFor(area: AreaId): RegionLayout {
  const o = byArea.get(area);
  if (o) return o;
  const i = interiors.get(area);
  if (i) return byRegion.get(i.region) ?? LAYOUTS[0];
  return LAYOUTS[0];
}

export function regionOfArea(area: AreaId): RegionId {
  return layoutFor(area).region;
}

/** Display name of an area (region name outdoors, interior name inside). */
export function areaName(area: AreaId): string {
  return interiors.get(area)?.name ?? layoutFor(area).name;
}

/** All NPCs that stand in `area` (interior NPCs live in their region's layout). */
export function npcsIn(area: AreaId): NpcDef[] {
  return layoutFor(area).npcs.filter((n) => n.area === area);
}

export function allNpcs(): NpcDef[] {
  return LAYOUTS.flatMap((l) => l.npcs);
}

export function findNpc(id: string): NpcDef | undefined {
  for (const l of LAYOUTS) {
    const n = l.npcs.find((x) => x.id === id);
    if (n) return n;
  }
  return undefined;
}

export function findLocation(id: string): { layout: RegionLayout; loc: LocationDef } | undefined {
  for (const l of LAYOUTS) {
    const loc = l.locations.find((x) => x.id === id);
    if (loc) return { layout: l, loc };
  }
  return undefined;
}

/** Battle backdrop for battles started in an area. */
export function backdropFor(area: AreaId): string {
  return interiors.get(area)?.backdrop ?? layoutFor(area).biome.backdrop;
}
