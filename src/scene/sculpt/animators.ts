// Procedural animation for sculpted creatures. One animator drives any skeleton by bone name, so a
// quadruped, biped, bird, serpent, ghost or golem only animates the parts it actually has.
import type * as THREE from 'three';
import type { AnimName } from '../../store/fxStore';
import type { BodyPlan } from './types';

export interface Pose {
  headPitch: number;
  headYaw: number;
  jaw: number;
  earsBack: number;
  tailLift: number;
  wagAmp: number;
  wagSpeed: number;
  arch: number;
  reach: number;
  frontLift: number;
  eyesClosed: number;
  flap: number; // extra wing beat
}

const bump = (x: number) => (x <= 0 || x >= 1 ? 0 : Math.sin(x * Math.PI));
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** Additive pose for a battle animation `dt` seconds after it started. Pure. */
export function reactionPose(name: AnimName, dt: number): Pose {
  const p: Pose = { headPitch: 0, headYaw: 0, jaw: 0, earsBack: 0, tailLift: 0, wagAmp: 0.16, wagSpeed: 1.9, arch: 0, reach: 0, frontLift: 0, eyesClosed: 0, flap: 0 };
  switch (name) {
    case 'attack': {
      const a = bump(dt / 0.6);
      p.headPitch = 0.22 * a;
      p.jaw = 0.5 * bump((dt - 0.08) / 0.4);
      p.earsBack = 0.6 * a;
      p.tailLift = 0.35 * a;
      p.reach = 0.5 * a;
      p.flap = 0.35 * a;
      break;
    }
    case 'special': {
      const a = bump(dt / 0.7);
      p.headPitch = -0.45 * a;
      p.jaw = 0.55 * a;
      p.arch = 0.16 * a;
      p.frontLift = a;
      p.tailLift = 0.5 * a;
      p.earsBack = 0.2 * a;
      p.flap = 0.7 * a * Math.sin(dt * 14);
      break;
    }
    case 'hit': {
      const q = clamp01(dt / 0.5), d = 1 - q;
      p.headPitch = -0.3 * bump(q);
      p.headYaw = 0.18 * Math.sin(dt * 40) * d;
      p.eyesClosed = q < 0.55 ? 1 : 0;
      p.earsBack = 0.85 * d;
      p.tailLift = -0.25 * d;
      p.flap = -0.25 * d;
      break;
    }
    case 'faint': {
      const q = clamp01(dt / 0.9);
      p.headPitch = 0.55 * q;
      p.eyesClosed = q > 0.12 ? 1 : 0;
      p.earsBack = 0.9 * q;
      p.tailLift = -0.5 * q;
      p.wagAmp = 0.16 * (1 - q);
      p.jaw = 0.12 * q;
      p.flap = -0.5 * q;
      break;
    }
    case 'enter': {
      const q = clamp01(dt / 0.9);
      p.earsBack = -0.25 * (1 - q);
      p.wagAmp = 0.16 + 0.45 * (1 - q);
      p.wagSpeed = 1.9 + 7 * (1 - q);
      p.flap = 0.4 * (1 - q) * Math.sin(dt * 12);
      break;
    }
    case 'buff': {
      const a = bump(dt / 0.6);
      p.headPitch = -0.25 * a;
      p.tailLift = 0.4 * a;
      p.wagAmp = 0.16 + 0.4 * a;
      p.wagSpeed = 1.9 + 8 * a;
      p.flap = 0.3 * a;
      break;
    }
    case 'dodge':
      p.headYaw = 0.3 * bump(dt / 0.45);
      break;
  }
  return p;
}

type Bones = Record<string, THREE.Bone | undefined>;

/** Apply idle motion plus the reaction pose to whatever bones exist. `t` is phase-shifted game time. */
export function animate(B: Bones, plan: BodyPlan, r: Pose, t: number, flapping: 'bird' | 'dragon' | null) {
  const br = Math.sin(t * (plan === 'golem' ? 1.4 : 2.3));
  if (B.chest) {
    B.chest.scale.set(1 + br * 0.018, 1 + br * 0.028, 1 + br * 0.01);
    if (B.neck) B.neck.scale.set(1 / B.chest.scale.x, 1 / B.chest.scale.y, 1 / B.chest.scale.z);
    B.chest.rotation.x = -r.arch;
  }
  if (B.spine) B.spine.rotation.x = br * 0.012 - r.arch * 0.5;
  if (B.root) B.root.rotation.z = Math.sin(t * 0.8) * (plan === 'golem' ? 0.03 : 0.012);
  if (B.neck) B.neck.rotation.x = Math.sin(t * 0.9) * 0.025 + r.headPitch * 0.4;
  if (B.head)
    B.head.rotation.set(
      Math.sin(t * 1.1) * 0.04 + r.headPitch * 0.6,
      Math.sin(t * 0.47) * 0.16 + Math.sin(t * 1.3) * 0.04 + r.headYaw,
      Math.sin(t * 0.37) * 0.07,
    );
  if (B.jaw) B.jaw.rotation.x = r.jaw;

  const tw = (o: number) => Math.pow(Math.max(0, Math.sin(t * 0.9 + o)), 24) * Math.sin(t * 40);
  if (B.earL) B.earL.rotation.set(-r.earsBack, 0, -0.05 - tw(0) * 0.12);
  if (B.earR) B.earR.rotation.set(-r.earsBack, 0, 0.05 + tw(2.1) * 0.12);

  for (let i = 0; B[`tail${i}`]; i++) {
    const bone = B[`tail${i}`]!;
    bone.rotation.y = r.wagAmp * Math.sin(t * r.wagSpeed - i * 0.75) * (0.5 + 0.18 * i);
    bone.rotation.x = (i === 0 ? r.tailLift : r.tailLift * 0.25) + Math.sin(t * 1.2 - i * 0.6) * 0.04;
  }

  for (const s of ['L', 'R']) {
    const sh = B[`sh${s}`], el = B[`el${s}`], wr = B[`wr${s}`];
    if (sh) sh.rotation.x = -r.reach - r.frontLift * 0.45;
    if (el) el.rotation.x = r.reach * 0.5 + r.frontLift * 0.9;
    if (wr) wr.rotation.x = -r.frontLift * 0.4;
    // arms (golem, ghost, biped)
    const arm = B[`arm${s}`], fore = B[`fore${s}`];
    const sx = s === 'L' ? 1 : -1;
    if (arm) arm.rotation.set(Math.sin(t * 1.3 + (sx > 0 ? 0 : Math.PI)) * 0.08 - r.reach * 1.1 - r.frontLift * 0.6, 0, sx * (0.06 + r.frontLift * 0.5));
    if (fore) fore.rotation.x = -0.15 - r.reach * 0.6 + Math.sin(t * 1.3) * 0.05;
    // biped legs: a slight bounce of the knees with breathing
    if (plan !== 'quad') {
      const hip = B[`hip${s}`], kn = B[`kn${s}`];
      if (hip) hip.rotation.x = br * 0.015 - r.reach * 0.2;
      if (kn) kn.rotation.x = -br * 0.02 + r.reach * 0.25;
    }
  }

  if (flapping) {
    const base = flapping === 'bird' ? Math.sin(t * 13) * 0.5 : Math.sin(t * 1.3) * 0.1;
    const a = base + r.flap;
    if (B.wingL) B.wingL.rotation.z = a;
    if (B.wingR) B.wingR.rotation.z = -a;
    if (B.wingL2) B.wingL2.rotation.z = a * 0.6;
    if (B.wingR2) B.wingR2.rotation.z = -a * 0.6;
  }

  for (let i = 0; B[`seg${i}`]; i++) {
    const s = B[`seg${i}`]!;
    s.rotation.y = 0.09 * Math.sin(t * 1.4 - i * 0.6);
    s.rotation.x = 0.025 * Math.sin(t * 1.1 - i * 0.5) - r.arch * 0.15;
  }

  for (let k = 0; B[`ten${k}_0`]; k++)
    for (let i = 0; B[`ten${k}_${i}`]; i++) {
      const s = B[`ten${k}_${i}`]!;
      s.rotation.x = 0.22 * Math.sin(t * 2 - i * 0.9 + k * 2.1);
      s.rotation.z = 0.14 * Math.sin(t * 1.6 - i + k);
    }
}
