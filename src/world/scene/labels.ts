// Text drawn into canvas textures (signs, name tags). Avoids loading font files over the network.
import * as THREE from 'three';

const cache = new Map<string, THREE.CanvasTexture>();

export interface LabelStyle {
  bg?: string;
  fg?: string;
  border?: string;
  font?: string;
  w?: number;
  h?: number;
}

export function labelTexture(text: string, st: LabelStyle = {}): THREE.CanvasTexture {
  const key = `${text}|${JSON.stringify(st)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const w = st.w ?? 512, h = st.h ?? 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  if (st.bg) {
    g.fillStyle = st.bg;
    const r = h * 0.22;
    g.beginPath();
    g.roundRect(4, 4, w - 8, h - 8, r);
    g.fill();
    if (st.border) {
      g.lineWidth = 6;
      g.strokeStyle = st.border;
      g.stroke();
    }
  }
  g.fillStyle = st.fg ?? '#fff';
  g.font = st.font ?? `bold ${Math.round(h * 0.5)}px system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = parseInt(/(\d+)px/.exec(g.font)?.[1] ?? '40', 10);
  while (g.measureText(text).width > w - 28 && size > 10) {
    size -= 2;
    g.font = g.font.replace(/\d+px/, `${size}px`);
  }
  g.fillText(text, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  cache.set(key, t);
  return t;
}
