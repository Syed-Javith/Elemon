// Region progression: which regions are unlocked, which are cleared, and the requirement checklist shown on
// the world map and at region gates. Pure functions of saved progress so they can be tested directly.
import { allNpcs, regionLayout } from './areas';
import { REGIONS, getRegion } from './regions';
import type { RegionDef, RegionId } from './types';

export interface ProgressView {
  level: number;
  defeatedTrainers: string[];
  quests: Record<string, { done?: boolean } | undefined>;
}

/** Trainers whose defeat clears a region: every outdoor trainer of its layout (Wardens included). */
export function regionTrainers(region: RegionId): string[] {
  const L = regionLayout(region);
  if (!L) return [];
  return L.npcs.filter((n) => n.team && n.area === L.area).map((n) => n.id);
}

export function regionCleared(region: RegionId, p: ProgressView): boolean {
  const ts = regionTrainers(region);
  return ts.length > 0 && ts.every((t) => p.defeatedTrainers.includes(t));
}

export interface Check {
  text: string;
  ok: boolean;
}

export function requirementChecks(r: RegionDef, p: ProgressView): Check[] {
  const u = r.unlock;
  if (!u) return [];
  const out: Check[] = [];
  if (u.minLevel) out.push({ text: `Partner Lv ${u.minLevel} (now ${p.level})`, ok: p.level >= u.minLevel });
  const npcs = allNpcs();
  for (const t of u.trainers ?? []) out.push({ text: `Defeat ${npcs.find((n) => n.id === t)?.name ?? t}`, ok: p.defeatedTrainers.includes(t) });
  for (const q of u.quests ?? []) out.push({ text: `Complete quest “${q}”`, ok: !!p.quests[q]?.done });
  if (u.region) out.push({ text: `Clear ${getRegion(u.region).name}`, ok: regionCleared(u.region, p) });
  return out;
}

/** Requirements met (it may still be unbuilt: see `regionPlayable`). */
export function regionUnlocked(id: RegionId, p: ProgressView): boolean {
  return requirementChecks(getRegion(id), p).every((c) => c.ok);
}

/** Built and travelable in this version of the game. */
export function regionPlayable(id: RegionId): boolean {
  return getRegion(id).playable && !!regionLayout(id);
}

export function canTravel(id: RegionId, p: ProgressView): boolean {
  return regionPlayable(id) && regionUnlocked(id, p);
}

export function playableRegions(): RegionDef[] {
  return REGIONS.filter((r) => regionPlayable(r.id));
}
