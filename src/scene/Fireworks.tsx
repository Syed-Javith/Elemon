import { hash, SoftPoints, type ParticleOut } from './vfx/SoftPoints';

const PER = 70;
const BURSTS = 4;
const PERIOD = 2.6;

function makeUpdate(group: number, spark: number) {
  return (i: number, o: ParticleOut) => {
    const t = performance.now() / 1000;
    const b = Math.floor(i / PER);
    const off = (group * BURSTS + b) * 0.55;
    const cyc = Math.floor((t + off) / PERIOD);
    const q = ((t + off) % PERIOD) / PERIOD;
    const seed = group * 100 + b * 10 + cyc;
    const cx = (hash(seed, 1) - 0.5) * 18;
    const cz = -6 - hash(seed, 2) * 10;
    const cy = 8 + hash(seed, 3) * 5;
    if (q < 0.18) {
      // rocket rising
      if (i % PER !== 0) return;
      const r = q / 0.18;
      o.x = cx;
      o.y = cy * r;
      o.z = cz;
      o.size = 0.35 * spark;
      o.alpha = 1;
      return;
    }
    const k = (q - 0.18) / 0.82;
    const th = hash(i, 1) * Math.PI * 2;
    const ph = Math.acos(hash(i, 2) * 2 - 1);
    const rr = (1 - Math.pow(1 - k, 3)) * 3.2;
    o.x = cx + Math.sin(ph) * Math.cos(th) * rr;
    o.y = cy + Math.cos(ph) * rr - k * k * 2.5;
    o.z = cz + Math.sin(ph) * Math.sin(th) * rr;
    o.size = 0.32 * spark * (1 - k * 0.6);
    o.alpha = 1 - k;
  };
}

const COLORS = ['#ff7a2f', '#3d8bff', '#4cc85a', '#ffd23d'];

/** `spark` enlarges the particles, for displays seen from far away. */
export function Fireworks({ spark = 1 }: { spark?: number }) {
  return (
    <group>
      {COLORS.map((c, g) => (
        <SoftPoints key={c} count={PER * BURSTS} color={c} core="#ffffff" update={makeUpdate(g, spark)} />
      ))}
    </group>
  );
}
