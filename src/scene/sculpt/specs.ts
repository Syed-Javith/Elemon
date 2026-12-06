// Every code-sculpted species. Pure data/builders: safe for the worker and for tests.
import { emberkitSpec } from './species/emberkit';
import { featherpipSpec } from './species/featherpip';
import { blazefangSpec, cindhoundSpec, infernoxSpec } from './species/fire';
import { sproutlingSpec, thornbackSpec, verdantuskSpec } from './species/grass';
import { pebblorSpec } from './species/pebblor';
import { serpentideSpec } from './species/serpentide';
import { drizzletSpec, rivershellSpec, tsunamawSpec } from './species/water';
import { gnawratSpec, sparkitSpec } from './species/wild';
import { wispookSpec } from './species/wispook';
import { wyrmlordSpec } from './species/wyrmlord';
import type { SculptSpec } from './types';

export const SCULPT_SPECS: Record<string, SculptSpec> = Object.fromEntries(
  [
    emberkitSpec, blazefangSpec, infernoxSpec,
    drizzletSpec, rivershellSpec, tsunamawSpec,
    sproutlingSpec, thornbackSpec, verdantuskSpec,
    gnawratSpec, featherpipSpec, sparkitSpec, pebblorSpec, wispookSpec, cindhoundSpec, serpentideSpec, wyrmlordSpec,
  ].map((s) => [s.id, s]),
);

export function getSculptSpec(id: string): SculptSpec {
  const s = SCULPT_SPECS[id];
  if (!s) throw new Error(`No sculpt spec for ${id}`);
  return s;
}
