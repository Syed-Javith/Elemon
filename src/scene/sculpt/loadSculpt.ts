// Loads (generates) a sculpt mesh once per species: in Web Workers when available, else inline.
// At most two generations run at once so a screen full of new creatures doesn't swamp the CPU.
import type { SculptMesh } from './sdf';
import { generateSculpt } from './sculpts';

const cache = new Map<string, Promise<SculptMesh>>();
const MAX_WORKERS = 2;
let running = 0;
const queue: (() => void)[] = [];

function slot<T>(job: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const run = () => {
      running++;
      job()
        .then(resolve, reject)
        .finally(() => {
          running--;
          queue.shift()?.();
        });
    };
    if (running < MAX_WORKERS) run();
    else queue.push(run);
  });
}

async function inline(id: string): Promise<SculptMesh> {
  return generateSculpt(id);
}

function viaWorker(id: string): Promise<SculptMesh> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./sculpt.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ ok: boolean; mesh?: SculptMesh; error?: string }>) => {
      worker.terminate();
      if (e.data.ok && e.data.mesh) resolve(e.data.mesh);
      else reject(new Error(e.data.error ?? 'sculpt worker failed'));
    };
    worker.onerror = (e) => {
      worker.terminate();
      reject(new Error(e.message || 'sculpt worker error'));
    };
    worker.postMessage({ id });
  });
}

export function loadSculpt(id: string): Promise<SculptMesh> {
  let p = cache.get(id);
  if (!p) {
    p = slot(() => (typeof Worker !== 'undefined' ? viaWorker(id).catch(() => inline(id)) : inline(id))).catch((err) => {
      cache.delete(id); // allow a later retry
      throw err;
    });
    cache.set(id, p);
  }
  return p;
}
