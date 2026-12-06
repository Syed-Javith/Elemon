// Copies the Draco decoder shipped with three.js into public/draco so GLB models
// can be decoded locally (no CDN fetch at runtime).
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'node_modules', 'three', 'examples', 'jsm', 'libs', 'draco', 'gltf');
const dest = join(root, 'public', 'draco');

if (!existsSync(src)) {
  console.log('[copy-draco] three not installed yet, skipping');
} else {
  mkdirSync(dest, { recursive: true });
  cpSync(src, dest, { recursive: true });
  console.log('[copy-draco] decoder copied to public/draco');
}
