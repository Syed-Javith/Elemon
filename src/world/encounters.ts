// Wild creature spawning for habitats: weighted spawn tables, rarity, spawn limits, cooldowns and safe
// spawn points. Kept outside React so spawns survive the trip into a battle and back.
import type { HabitatDef, SpawnEntry, V2 } from './types';

export type Rand = () => number;

export const ENCOUNTER = {
  globalMax: 7, // wild creatures visible at once across the region
  minSpawnDist: 7, // never spawn closer than this to the player
  activateDist: 55, // habitats further than this from the player stay empty
  respawnMin: 6, // seconds before an emptied slot refills
  respawnMax: 14,
  postBattleGrace: 3.5, // seconds after a battle during which no encounter triggers
  triggerDist: 1.7, // touching distance that starts a battle
  rareShare: 0.12, // entries below this share of the table are "rare"
};

export function tableTotal(t: SpawnEntry[]) {
  return t.reduce((a, e) => a + e.weight, 0);
}

export function isRare(e: SpawnEntry, t: SpawnEntry[]) {
  return e.weight / tableTotal(t) < ENCOUNTER.rareShare;
}

/** Weighted pick from a spawn table; returns the entry and a level in its range. */
export function rollSpawn(t: SpawnEntry[], rand: Rand): { entry: SpawnEntry; level: number } {
  let x = rand() * tableTotal(t);
  let entry = t[t.length - 1];
  for (const e of t) {
    x -= e.weight;
    if (x < 0) {
      entry = e;
      break;
    }
  }
  const level = entry.minLevel + Math.floor(rand() * (entry.maxLevel - entry.minLevel + 1));
  return { entry, level };
}

/** A random walkable point inside the habitat that is not near the player. */
export function spawnPoint(h: HabitatDef, player: V2, rand: Rand, walkable: (x: number, z: number) => boolean, tries = 16): V2 | null {
  for (let i = 0; i < tries; i++) {
    const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * h.radius * 0.9;
    const x = h.center[0] + Math.cos(a) * d, z = h.center[1] + Math.sin(a) * d;
    if (Math.hypot(x - player[0], z - player[1]) < ENCOUNTER.minSpawnDist) continue;
    if (!walkable(x, z)) continue;
    return [x, z];
  }
  return null;
}

export interface WildSpawn {
  uid: number;
  habitat: string;
  species: string;
  level: number;
  rare: boolean;
  x: number;
  z: number;
  heading: number;
  target: V2;
  speed: number;
  pause: number; // seconds left standing still
}

/** Owns the live wild creatures of a region. `tick` is driven by the world scene each frame. */
export class EncounterDirector {
  spawns: WildSpawn[] = [];
  private cooldown = new Map<string, number>(); // habitat → time it may spawn again
  private uid = 1;
  graceUntil = 0;
  constructor(
    private habitats: HabitatDef[],
    private rand: Rand = Math.random,
  ) {}

  /** Spawn/despawn for the current player position. `now` is in seconds. */
  update(now: number, player: V2, walkable: (x: number, z: number) => boolean) {
    // despawn creatures whose habitat is far away
    this.spawns = this.spawns.filter((s) => {
      const h = this.habitats.find((x) => x.id === s.habitat)!;
      return Math.hypot(h.center[0] - player[0], h.center[1] - player[1]) < ENCOUNTER.activateDist + 15;
    });
    if (this.spawns.length >= ENCOUNTER.globalMax) return;
    for (const h of this.habitats) {
      if (this.spawns.length >= ENCOUNTER.globalMax) break;
      if (Math.hypot(h.center[0] - player[0], h.center[1] - player[1]) > ENCOUNTER.activateDist) continue;
      const active = this.spawns.filter((s) => s.habitat === h.id).length;
      if (active >= h.maxActive) continue;
      if ((this.cooldown.get(h.id) ?? 0) > now) continue;
      const p = spawnPoint(h, player, this.rand, walkable);
      if (!p) continue;
      const { entry, level } = rollSpawn(h.table, this.rand);
      this.spawns.push({
        uid: this.uid++, habitat: h.id, species: entry.species, level, rare: isRare(entry, h.table),
        x: p[0], z: p[1], heading: this.rand() * Math.PI * 2, target: p, speed: 0.7 + this.rand() * 0.6, pause: this.rand() * 2,
      });
      // stagger refills so a habitat doesn't pop to full instantly
      this.cooldown.set(h.id, now + 1.5 + this.rand() * 2);
    }
  }

  /** Wander inside the habitat; returns the spawn the player touched (if any). */
  step(dt: number, now: number, player: V2, walkable: (x: number, z: number) => boolean): WildSpawn | null {
    let touched: WildSpawn | null = null;
    for (const s of this.spawns) {
      const h = this.habitats.find((x) => x.id === s.habitat)!;
      const dp = Math.hypot(s.x - player[0], s.z - player[1]);
      if (s.pause > 0) s.pause -= dt;
      else {
        const dx = s.target[0] - s.x, dz = s.target[1] - s.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.3) {
          s.pause = 1 + this.rand() * 3;
          const a = this.rand() * Math.PI * 2, r = Math.sqrt(this.rand()) * h.radius * 0.85;
          const t: V2 = [h.center[0] + Math.cos(a) * r, h.center[1] + Math.sin(a) * r];
          if (walkable(t[0], t[1])) s.target = t;
        } else {
          const step = Math.min(d, s.speed * dt);
          const nx = s.x + (dx / d) * step, nz = s.z + (dz / d) * step;
          if (walkable(nx, nz)) {
            s.x = nx;
            s.z = nz;
          } else s.target = [s.x, s.z];
          const want = Math.atan2(dx, dz);
          let da = want - s.heading;
          da = Math.atan2(Math.sin(da), Math.cos(da));
          s.heading += da * Math.min(1, dt * 6);
        }
      }
      // curious creatures turn to look at a nearby player
      if (dp < 6 && s.pause > 0) {
        const want = Math.atan2(player[0] - s.x, player[1] - s.z);
        let da = want - s.heading;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        s.heading += da * Math.min(1, dt * 4);
      }
      if (!touched && now >= this.graceUntil && dp < ENCOUNTER.triggerDist) touched = s;
    }
    return touched;
  }

  /** Remove a spawn (battled) and start its habitat's respawn cooldown. */
  consume(uid: number, now: number) {
    const s = this.spawns.find((x) => x.uid === uid);
    this.spawns = this.spawns.filter((x) => x.uid !== uid);
    if (s) this.cooldown.set(s.habitat, now + ENCOUNTER.respawnMin + this.rand() * (ENCOUNTER.respawnMax - ENCOUNTER.respawnMin));
    this.graceUntil = now + ENCOUNTER.postBattleGrace;
  }

  clear() {
    this.spawns = [];
  }
}
