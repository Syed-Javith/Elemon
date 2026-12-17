// Synthesized retro audio: SFX, procedural creature cries, positional panning and short chiptune motifs.
import type { Camera, Vector3 } from 'three';
import { Vector3 as V3 } from 'three';
import { getSpecies } from '../data/species';
import type { TypeId } from '../data/types';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicBus: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let muted = false;

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0.35;
    musicBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

export function setMuted(m: boolean) {
  muted = m;
  if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.5, ctx.currentTime, 0.02);
}

const fwd = new V3();
export function setListener(camera: Camera) {
  if (!ctx) return;
  const l = ctx.listener;
  const p = camera.position;
  camera.getWorldDirection(fwd);
  if (l.positionX) {
    l.positionX.value = p.x;
    l.positionY.value = p.y;
    l.positionZ.value = p.z;
    l.forwardX.value = fwd.x;
    l.forwardY.value = fwd.y;
    l.forwardZ.value = fwd.z;
    l.upX.value = 0;
    l.upY.value = 1;
    l.upZ.value = 0;
  } else {
    l.setPosition(p.x, p.y, p.z);
    l.setOrientation(fwd.x, fwd.y, fwd.z, 0, 1, 0);
  }
}

function out(pos?: Vector3): AudioNode | null {
  if (!ctx || !master) return null;
  if (!pos) return master;
  const pan = ctx.createPanner();
  pan.panningModel = 'HRTF';
  pan.distanceModel = 'inverse';
  pan.refDistance = 5;
  pan.rolloffFactor = 0.6;
  pan.positionX.value = pos.x;
  pan.positionY.value = pos.y + 0.8;
  pan.positionZ.value = pos.z;
  pan.connect(master);
  return pan;
}

interface ToneOpts {
  type?: OscillatorType;
  freq: number;
  to?: number;
  dur: number;
  vol?: number;
  delay?: number;
  attack?: number;
  pos?: Vector3;
  dest?: AudioNode | null;
  fm?: { ratio: number; depth: number };
}

function tone(o: ToneOpts) {
  if (!ctx) return;
  const dest = o.dest ?? out(o.pos);
  if (!dest) return;
  const t0 = ctx.currentTime + (o.delay ?? 0);
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = o.type ?? 'square';
  osc.frequency.setValueAtTime(o.freq, t0);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t0 + o.dur);
  const vol = o.vol ?? 0.2;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + (o.attack ?? 0.01));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
  if (o.fm) {
    const mod = ctx.createOscillator();
    const mg = ctx.createGain();
    mod.frequency.setValueAtTime(o.freq * o.fm.ratio, t0);
    if (o.to) mod.frequency.exponentialRampToValueAtTime(Math.max(20, o.to * o.fm.ratio), t0 + o.dur);
    mg.gain.value = o.fm.depth;
    mod.connect(mg).connect(osc.frequency);
    mod.start(t0);
    mod.stop(t0 + o.dur + 0.05);
  }
  osc.connect(g).connect(dest);
  osc.start(t0);
  osc.stop(t0 + o.dur + 0.05);
}

interface NoiseOpts {
  dur: number;
  vol?: number;
  freq?: number;
  to?: number;
  q?: number;
  delay?: number;
  pos?: Vector3;
  type?: BiquadFilterType;
}

function noise(o: NoiseOpts) {
  if (!ctx || !noiseBuf) return;
  const dest = out(o.pos);
  if (!dest) return;
  const t0 = ctx.currentTime + (o.delay ?? 0);
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = o.type ?? 'bandpass';
  f.Q.value = o.q ?? 1;
  f.frequency.setValueAtTime(o.freq ?? 1200, t0);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t0 + o.dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(o.vol ?? 0.2, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
  src.connect(f).connect(g).connect(dest);
  src.start(t0, Math.random() * 0.5);
  src.stop(t0 + o.dur + 0.05);
}

const NOTE: Record<string, number> = {};
['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'].forEach((n, i) => {
  for (let oct = 2; oct <= 7; oct++) NOTE[`${n}${oct}`] = 440 * Math.pow(2, (i - 9 + (oct - 4) * 12) / 12);
});

type Seq = [string | null, number][]; // note, beats

function playSeq(seq: Seq, bpm: number, type: OscillatorType, vol: number, delay = 0, dest?: AudioNode | null): number {
  const beat = 60 / bpm;
  let t = delay;
  for (const [n, beats] of seq) {
    if (n) tone({ type, freq: NOTE[n], dur: beats * beat * 0.92, vol, delay: t, attack: 0.005, dest: dest ?? master });
    t += beats * beat;
  }
  return t;
}

const typeVoice: Record<TypeId, () => void> = {
  normal: () => noise({ dur: 0.18, freq: 900, to: 300, vol: 0.25 }),
  fire: () => noise({ dur: 0.6, freq: 500, to: 2500, q: 0.7, vol: 0.3 }),
  water: () => noise({ dur: 0.6, freq: 2400, to: 600, q: 2, vol: 0.25 }),
  grass: () => {
    for (let i = 0; i < 5; i++) noise({ dur: 0.1, freq: 3000 + i * 300, vol: 0.12, delay: i * 0.07, q: 4 });
  },
  electric: () => {
    tone({ type: 'sawtooth', freq: 900, to: 120, dur: 0.35, vol: 0.18, fm: { ratio: 7.3, depth: 600 } });
    noise({ dur: 0.3, freq: 5000, q: 0.5, vol: 0.15 });
  },
  rock: () => noise({ dur: 0.5, freq: 200, to: 80, q: 0.8, vol: 0.4, type: 'lowpass' }),
  flying: () => noise({ dur: 0.6, freq: 800, to: 1800, q: 3, vol: 0.2 }),
  ghost: () => tone({ type: 'sine', freq: 300, to: 150, dur: 0.8, vol: 0.2, fm: { ratio: 0.5, depth: 80 } }),
  poison: () => {
    for (let i = 0; i < 4; i++) tone({ type: 'sine', freq: 200 + Math.random() * 300, to: 90, dur: 0.15, vol: 0.15, delay: i * 0.09 });
  },
  dragon: () => {
    tone({ type: 'sawtooth', freq: 110, to: 70, dur: 0.9, vol: 0.2, fm: { ratio: 1.5, depth: 90 } });
    noise({ dur: 0.9, freq: 400, to: 1200, vol: 0.18 });
  },
  fighting: () => noise({ dur: 0.15, freq: 600, to: 200, vol: 0.35, type: 'lowpass' }),
  ice: () => {
    // glassy chimes over a cold hiss
    for (let i = 0; i < 4; i++) tone({ type: 'triangle', freq: 1800 + i * 420, to: 2600 + i * 300, dur: 0.22, vol: 0.08, delay: i * 0.05 });
    noise({ dur: 0.5, freq: 6000, to: 3000, q: 1.5, vol: 0.12, type: 'highpass' });
  },
  dark: () => {
    tone({ type: 'sawtooth', freq: 90, to: 55, dur: 0.6, vol: 0.18, fm: { ratio: 0.51, depth: 40 } });
    noise({ dur: 0.35, freq: 300, to: 120, q: 2, vol: 0.2, type: 'lowpass' });
  },
  psychic: () => {
    tone({ type: 'sine', freq: 520, to: 780, dur: 0.7, vol: 0.14, fm: { ratio: 2.01, depth: 120 } });
    tone({ type: 'sine', freq: 780, to: 1040, dur: 0.6, vol: 0.08, delay: 0.08 });
  },
};

export const sfx = {
  text: () => tone({ type: 'square', freq: 1320, dur: 0.03, vol: 0.04 }),
  blip: () => tone({ type: 'square', freq: 880, dur: 0.05, vol: 0.08 }),
  select: () => {
    tone({ type: 'square', freq: 988, dur: 0.06, vol: 0.1 });
    tone({ type: 'square', freq: 1318, dur: 0.08, vol: 0.1, delay: 0.06 });
  },
  back: () => tone({ type: 'square', freq: 660, to: 440, dur: 0.08, vol: 0.08 }),
  move: (type: TypeId, _pos?: Vector3, _category?: string) => typeVoice[type](),
  hit: (typeMult: number, crit: boolean, pos?: Vector3) => {
    const strong = typeMult > 1 || crit;
    noise({ dur: strong ? 0.35 : 0.2, freq: strong ? 1500 : 900, to: 150, q: 0.6, vol: strong ? 0.5 : typeMult < 1 ? 0.18 : 0.32, pos });
    tone({ type: 'square', freq: strong ? 220 : 160, to: 50, dur: 0.18, vol: 0.2, pos });
    if (strong) tone({ type: 'square', freq: 1800, to: 900, dur: 0.12, vol: 0.12, delay: 0.05 });
  },
  miss: () => noise({ dur: 0.3, freq: 500, to: 2500, q: 2, vol: 0.15 }),
  status: (pos?: Vector3) => {
    for (let i = 0; i < 3; i++) tone({ type: 'triangle', freq: 600 - i * 120, dur: 0.12, vol: 0.12, delay: i * 0.1, pos });
  },
  statUp: () => {
    for (let i = 0; i < 6; i++) tone({ type: 'square', freq: 400 + i * 120, dur: 0.07, vol: 0.08, delay: i * 0.05 });
  },
  statDown: () => {
    for (let i = 0; i < 6; i++) tone({ type: 'square', freq: 1000 - i * 120, dur: 0.07, vol: 0.08, delay: i * 0.05 });
  },
  heal: () => playSeq([['C5', 0.5], ['E5', 0.5], ['G5', 0.5], ['C6', 1]], 360, 'triangle', 0.15),
  faint: (pos?: Vector3) => tone({ type: 'square', freq: 700, to: 60, dur: 0.9, vol: 0.18, pos }),
  sendOut: () => noise({ dur: 0.35, freq: 3000, to: 600, q: 1.5, vol: 0.2 }),
  run: () => {
    for (let i = 0; i < 3; i++) noise({ dur: 0.08, freq: 1500, vol: 0.15, delay: i * 0.12 });
  },
  xpFill: () => tone({ type: 'square', freq: 500, to: 1500, dur: 0.6, vol: 0.05 }),
  levelUp: () => playSeq([['G5', 0.5], ['G5', 0.5], ['G5', 0.5], ['C6', 1.5]], 400, 'square', 0.1),
  step: (surface: 'grass' | 'hard') =>
    surface === 'grass'
      ? noise({ dur: 0.07, freq: 2600 + Math.random() * 900, q: 1.2, vol: 0.035 })
      : noise({ dur: 0.05, freq: 700 + Math.random() * 200, q: 2, vol: 0.05, type: 'lowpass' }),
  discover: () => playSeq([['G5', 0.5], ['C6', 0.5], ['E6', 1]], 300, 'triangle', 0.1),
  alert: () => {
    tone({ type: 'square', freq: 1568, dur: 0.08, vol: 0.09 });
    tone({ type: 'square', freq: 2093, dur: 0.14, vol: 0.09, delay: 0.09 });
  },
  learn: () => playSeq([['E5', 0.5], ['G5', 0.5], ['B5', 0.5], ['E6', 1.5]], 380, 'square', 0.09),
  defeat: () => playSeq([['E4', 1], ['D#4', 1], ['D4', 1], ['C#4', 3]], 160, 'triangle', 0.18),
  heartbeat: () => {
    tone({ type: 'square', freq: 1046, dur: 0.12, vol: 0.06 });
    tone({ type: 'square', freq: 784, dur: 0.12, vol: 0.06, delay: 0.16 });
  },
  evoHum: (seconds: number) => {
    if (!ctx || !master) return;
    tone({ type: 'sawtooth', freq: 110, to: 880, dur: seconds, vol: 0.05, attack: 0.5, fm: { ratio: 2, depth: 40 } });
    tone({ type: 'sine', freq: 220, to: 1760, dur: seconds, vol: 0.08, attack: 0.5 });
  },
  evoBurst: () => {
    noise({ dur: 1.2, freq: 3000, to: 200, q: 0.4, vol: 0.4 });
    tone({ type: 'square', freq: 1760, to: 220, dur: 0.6, vol: 0.12 });
  },
  /** Original evolution fanfare. */
  evoJingle: () => {
    const lead: Seq = [['C5', 0.5], ['E5', 0.5], ['G5', 0.5], ['C6', 1], ['B5', 0.5], ['G5', 0.5], ['A5', 0.5], ['F5', 0.5], ['D6', 2], [null, 0.25], ['C6', 0.5], ['D6', 0.5], ['E6', 3]];
    const bass: Seq = [['C3', 2], ['G3', 1], ['E3', 1], ['F3', 2], ['G3', 2.25], ['C3', 1], ['C4', 3]];
    playSeq(lead, 200, 'square', 0.1);
    playSeq(bass, 200, 'triangle', 0.18);
  },
  championFanfare: () => {
    const lead: Seq = [['G4', 0.5], ['C5', 0.5], ['E5', 0.5], ['G5', 1.5], ['E5', 0.5], ['G5', 2], ['A5', 0.5], ['G5', 0.5], ['F5', 0.5], ['E5', 0.5], ['D5', 0.5], ['E5', 0.5], ['C6', 4]];
    const bass: Seq = [['C3', 2], ['G3', 2], ['C3', 2], ['F3', 2], ['G3', 2], ['C3', 4]];
    playSeq(lead, 180, 'square', 0.11);
    playSeq(bass, 180, 'triangle', 0.18);
  },
};

/** Procedural creature cry built from per-species FM parameters. */
export function cry(speciesId: string, pos?: Vector3, pitch = 1) {
  if (!ctx) return;
  const c = getSpecies(speciesId).cry;
  const base = c.base * pitch;
  tone({ type: 'sawtooth', freq: base, to: base * c.sweep, dur: c.dur, vol: 0.13, attack: 0.03, fm: { ratio: c.ratio, depth: c.depth }, pos });
  tone({ type: 'square', freq: base * 1.01, to: base * c.sweep * 1.2, dur: c.dur * 0.8, vol: 0.06, delay: c.dur * 0.15, pos });
  if (c.noise > 0) noise({ dur: c.dur, freq: base * 3, q: 1, vol: 0.2 * c.noise, pos });
}

// ---- Low HP warning loop ----
let lowHpTimer: ReturnType<typeof setInterval> | null = null;
export function setLowHp(on: boolean) {
  if (on && lowHpTimer === null) {
    sfx.heartbeat();
    lowHpTimer = setInterval(() => sfx.heartbeat(), 700);
  } else if (!on && lowHpTimer !== null) {
    clearInterval(lowHpTimer);
    lowHpTimer = null;
  }
}

// ---- Looping chiptune music (original) ----
let musicTimer: ReturnType<typeof setInterval> | null = null;
let musicGain: GainNode | null = null;

function loop(lead: Seq, bass: Seq, bpm: number) {
  stopMusic();
  if (!ctx || !musicBus) return;
  const g = ctx.createGain();
  g.gain.value = 1;
  g.connect(musicBus);
  musicGain = g;
  const beatLen = 60 / bpm;
  const total = lead.reduce((a, [, b]) => a + b, 0) * beatLen;
  const play = () => {
    playSeq(lead, bpm, 'square', 0.06, 0.05, g);
    playSeq(bass, bpm, 'triangle', 0.12, 0.05, g);
    // Light percussion.
    const beats = Math.floor(total / beatLen);
    for (let i = 0; i < beats; i++) {
      if (!ctx || !noiseBuf) break;
      const t0 = ctx.currentTime + 0.05 + i * beatLen;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const f = ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = i % 2 ? 6000 : 2000;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(i % 2 ? 0.03 : 0.06, t0);
      ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.06);
      src.connect(f).connect(ng).connect(g);
      src.start(t0);
      src.stop(t0 + 0.08);
    }
  };
  play();
  musicTimer = setInterval(play, total * 1000);
}

function stopMusic() {
  if (musicTimer !== null) clearInterval(musicTimer);
  musicTimer = null;
  if (musicGain && ctx) {
    const g = musicGain;
    g.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    setTimeout(() => g.disconnect(), 400);
  }
  musicGain = null;
}

export const music = {
  battle: (champion: boolean) => {
    const lead: Seq = champion
      ? [['E5', 0.5], ['E5', 0.5], ['G5', 0.5], ['E5', 0.5], ['A5', 1], ['G5', 0.5], ['E5', 0.5], ['D5', 0.5], ['E5', 0.5], ['B4', 0.5], ['D5', 0.5], ['E5', 2],
         ['C6', 0.5], ['B5', 0.5], ['A5', 0.5], ['G5', 0.5], ['A5', 1], ['E5', 1], ['F5', 0.5], ['G5', 0.5], ['A5', 0.5], ['B5', 0.5], ['E6', 2]]
      : [['A4', 0.5], ['C5', 0.5], ['E5', 0.5], ['A5', 0.5], ['G5', 1], ['E5', 1], ['F5', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 0.5], ['D5', 2],
         ['A4', 0.5], ['C5', 0.5], ['E5', 0.5], ['A5', 0.5], ['B5', 1], ['G5', 1], ['A5', 0.5], ['G5', 0.5], ['E5', 0.5], ['D5', 0.5], ['E5', 2]];
    const bass: Seq = champion
      ? [['E3', 1], ['E3', 1], ['E3', 1], ['E3', 1], ['C3', 1], ['C3', 1], ['D3', 1], ['D3', 1], ['A2', 1], ['A2', 1], ['A2', 1], ['A2', 1], ['B2', 1], ['B2', 1], ['E3', 2]]
      : [['A2', 1], ['A2', 1], ['A2', 1], ['A2', 1], ['F2', 1], ['F2', 1], ['G2', 1], ['G2', 1], ['A2', 1], ['A2', 1], ['A2', 1], ['A2', 1], ['E2', 1], ['E2', 1], ['A2', 2]];
    loop(lead, bass, champion ? 168 : 150);
  },
  victory: () => {
    stopMusic();
    if (!ctx) return;
    playSeq([['C5', 0.5], ['E5', 0.5], ['G5', 0.5], ['C6', 1.5], ['A5', 0.5], ['B5', 0.5], ['C6', 3]], 190, 'square', 0.1, 0, musicBus);
    playSeq([['C3', 1.5], ['G3', 1.5], ['F3', 1], ['G3', 1], ['C3', 3]], 190, 'triangle', 0.18, 0, musicBus);
  },
  /** Gentle pastoral loop for Verdant Meadow. */
  meadow: () => {
    const lead: Seq = [['E5', 1], ['G5', 0.5], ['A5', 0.5], ['G5', 1], ['E5', 1], ['D5', 1], ['E5', 0.5], ['G5', 0.5], ['C5', 2],
      ['E5', 1], ['G5', 0.5], ['A5', 0.5], ['C6', 1], ['B5', 0.5], ['A5', 0.5], ['G5', 1], ['A5', 0.5], ['E5', 0.5], ['G5', 2],
      [null, 1], ['A5', 0.5], ['G5', 0.5], ['E5', 1], ['D5', 1], ['C5', 1], ['D5', 0.5], ['E5', 0.5], ['D5', 2],
      ['E5', 1], ['G5', 0.5], ['E5', 0.5], ['D5', 1], ['C5', 1], ['D5', 1], ['G4', 1], ['C5', 2]];
    const bass: Seq = [['C3', 2], ['G3', 2], ['F3', 2], ['C3', 2], ['A2', 2], ['E3', 2], ['F3', 2], ['G3', 2],
      ['F3', 2], ['C3', 2], ['A2', 2], ['G2', 2], ['F2', 2], ['G2', 2], ['C3', 4]];
    loopSoft(lead, bass, 104);
  },
  /** season: a music-box tune with sleigh bells. Original melody. */
  winter: () => {
    const lead: Seq = [['G5', 0.75], ['E5', 0.25], ['C5', 1], ['D5', 0.5], ['E5', 0.5], ['G5', 1], ['A5', 0.75], ['G5', 0.25], ['E5', 1], ['D5', 2],
      ['C5', 0.75], ['D5', 0.25], ['E5', 1], ['A5', 0.5], ['G5', 0.5], ['E5', 1], ['F5', 0.5], ['E5', 0.5], ['D5', 1], ['G5', 2],
      ['C6', 1], ['B5', 0.5], ['G5', 0.5], ['A5', 1], ['E5', 1], ['F5', 0.75], ['A5', 0.25], ['G5', 1], ['E5', 2],
      ['D5', 0.5], ['E5', 0.5], ['F5', 1], ['A5', 0.5], ['G5', 0.5], ['B4', 1], ['D5', 1], ['E5', 0.5], ['D5', 0.5], ['C5', 2]];
    const bass: Seq = [['C3', 2], ['G3', 2], ['A2', 2], ['G2', 2], ['A2', 2], ['E3', 2], ['F3', 2], ['G3', 2],
      ['C3', 2], ['F3', 2], ['D3', 2], ['C3', 2], ['F3', 2], ['G2', 2], ['G3', 2], ['C3', 2]];
    const shimmer = lead.map(([n, b]) => [n && n.replace(/\d/, (o) => String(+o + 1)), b] as Seq[number]);
    loopSoft(lead, bass, 96, (g) => {
      playSeq(shimmer, 96, 'sine', 0.028, 0.05, g);
      for (let i = 0; i < 64; i++)
        for (const freq of [5200, 6730, 8120]) tone({ type: 'sine', freq, dur: 0.11, vol: i % 2 ? 0.004 : 0.009, delay: 0.05 + i * (30 / 96), attack: 0.003, dest: g });
    });
  },
  /** Upbeat indoor loop for the Training Center. */
  training: () => {
    const lead: Seq = [['C5', 0.5], ['E5', 0.5], ['G5', 0.5], ['E5', 0.5], ['F5', 0.5], ['A5', 0.5], ['G5', 1], ['E5', 0.5], ['G5', 0.5], ['C6', 0.5], ['B5', 0.5], ['A5', 1], ['G5', 1],
      ['F5', 0.5], ['E5', 0.5], ['D5', 0.5], ['E5', 0.5], ['F5', 0.5], ['G5', 0.5], ['A5', 1], ['G5', 0.5], ['F5', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 2]];
    const bass: Seq = [['C3', 1], ['C3', 1], ['F3', 1], ['G3', 1], ['C3', 1], ['E3', 1], ['F3', 1], ['G3', 1],
      ['D3', 1], ['D3', 1], ['F3', 1], ['F3', 1], ['G3', 1], ['G3', 1], ['C3', 2]];
    loopSoft(lead, bass, 128);
  },
  stop: () => {
    stopMusic();
    ambience.stop();
  },
};

/** Music without the percussion track and at a lower level, for exploration. */
function loopSoft(lead: Seq, bass: Seq, bpm: number, extra?: (g: GainNode) => void) {
  stopMusic();
  if (!ctx || !musicBus) return;
  const g = ctx.createGain();
  g.gain.value = 0.75;
  g.connect(musicBus);
  musicGain = g;
  const total = lead.reduce((a, [, b]) => a + b, 0) * (60 / bpm);
  const play = () => {
    playSeq(lead, bpm, 'triangle', 0.07, 0.05, g);
    playSeq(bass, bpm, 'sine', 0.12, 0.05, g);
    extra?.(g);
  };
  play();
  musicTimer = setInterval(play, total * 1000);
}

// ---- Exploration ambience: wind bed, river rush (by distance) and procedural birdsong ----
let ambWind: { src: AudioBufferSourceNode; g: GainNode } | null = null;
let ambWater: { src: AudioBufferSourceNode; g: GainNode } | null = null;
let birdTimer: ReturnType<typeof setTimeout> | null = null;

function bed(freq: number, q: number, type: BiquadFilterType) {
  if (!ctx || !noiseBuf || !master) return null;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.value = 0;
  src.connect(f).connect(g).connect(master);
  src.start();
  return { src, g };
}

function chirp() {
  if (!ctx) return;
  const base = 2200 + Math.random() * 1800;
  const n = 2 + Math.floor(Math.random() * 4);
  for (let i = 0; i < n; i++) tone({ type: 'sine', freq: base * (1 + Math.random() * 0.15), to: base * (1.3 + Math.random() * 0.4), dur: 0.07, vol: 0.025, delay: i * (0.09 + Math.random() * 0.05) });
}

export const ambience = {
  start(outdoor: boolean) {
    ambience.stop();
    if (!ctx) return;
    if (outdoor) {
      ambWind = bed(500, 0.5, 'lowpass');
      ambWater = bed(1400, 0.6, 'bandpass');
      if (ambWind) ambWind.g.gain.setTargetAtTime(0.035, ctx.currentTime, 1);
      const sing = () => {
        chirp();
        birdTimer = setTimeout(sing, 1500 + Math.random() * 4500);
      };
      birdTimer = setTimeout(sing, 1200);
    } else {
      ambWind = bed(180, 0.7, 'lowpass'); // indoor room tone
      if (ambWind) ambWind.g.gain.setTargetAtTime(0.02, ctx.currentTime, 1);
    }
  },
  /** 0..1 river proximity. */
  setWater(v: number) {
    if (ambWater && ctx) ambWater.g.gain.setTargetAtTime(0.07 * Math.max(0, Math.min(1, v)), ctx.currentTime, 0.4);
  },
  stop() {
    for (const b of [ambWind, ambWater]) {
      if (!b || !ctx) continue;
      b.g.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
      const s = b.src;
      setTimeout(() => s.stop(), 800);
    }
    ambWind = ambWater = null;
    if (birdTimer !== null) clearTimeout(birdTimer);
    birdTimer = null;
  },
};
