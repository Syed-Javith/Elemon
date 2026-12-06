// Generates sculpt meshes from their specs. Pure (worker- and test-safe).
import { meshSculpt, type SculptMesh } from './sdf';
import { SCULPT_SPECS } from './specs';

export function hasSculpt(speciesId: string): boolean {
  return speciesId in SCULPT_SPECS;
}

export function generateSculpt(speciesId: string): SculptMesh {
  const spec = SCULPT_SPECS[speciesId];
  if (!spec) throw new Error(`No sculpt for ${speciesId}`);
  const b = spec.build(spec.cell);
  return meshSculpt(b.prims, b.bones, { cell: spec.cell, ao: 0.6, skinSoft: 0.03 });
}
