// Generates sculpt meshes off the main thread.
import { generateSculpt } from './sculpts';

self.onmessage = (e: MessageEvent<{ id: string }>) => {
  try {
    const m = generateSculpt(e.data.id);
    const transfer = [m.positions, m.normals, m.colors, m.rough, m.glow, m.surfA, m.surfB, m.skinIndex, m.skinWeight, m.index].map((a) => a.buffer);
    (self as unknown as Worker).postMessage({ ok: true, mesh: m }, transfer);
  } catch (err) {
    (self as unknown as Worker).postMessage({ ok: false, error: String(err) });
  }
};
