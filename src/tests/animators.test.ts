import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { AnimName } from '../store/fxStore';
import { animate, reactionPose } from '../scene/sculpt/animators';
import type { BodyPlan } from '../scene/sculpt/types';

const ANIMS: AnimName[] = ['idle', 'enter', 'attack', 'special', 'hit', 'buff', 'dodge', 'faint'];
const PLANS: BodyPlan[] = ['quad', 'biped', 'bird', 'serpent', 'ghost', 'golem'];

describe('reactionPose', () => {
  it('returns finite values for every animation over its whole duration', () => {
    for (const a of ANIMS)
      for (let dt = 0; dt <= 1.5; dt += 0.05) {
        const p = reactionPose(a, dt);
        for (const [k, v] of Object.entries(p)) expect(Number.isFinite(v), `${a}.${k}@${dt}`).toBe(true);
      }
  });

  it('settles back to the idle pose once a one-shot animation is over', () => {
    const idle = reactionPose('idle', 0);
    for (const a of ['attack', 'special', 'hit', 'buff', 'dodge', 'enter'] as AnimName[]) {
      const p = reactionPose(a, 2);
      expect(p.headPitch).toBeCloseTo(idle.headPitch, 3);
      expect(p.jaw).toBeCloseTo(idle.jaw, 3);
      expect(p.flap).toBeCloseTo(idle.flap, 3);
    }
  });

  it('keeps the faint pose held (eyes closed, head down)', () => {
    const p = reactionPose('faint', 3);
    expect(p.eyesClosed).toBe(1);
    expect(p.headPitch).toBeGreaterThan(0.3);
  });
});

describe('animate', () => {
  it('tolerates any subset of bones for every body plan', () => {
    const full: Record<string, THREE.Bone> = {};
    for (const n of ['root', 'spine', 'chest', 'neck', 'head', 'jaw', 'earL', 'earR', 'shL', 'elR', 'armL', 'foreR', 'hipL', 'knR', 'wingL', 'wingR2', 'tail0', 'tail1', 'seg0', 'seg1', 'ten0_0', 'ten0_1'])
      full[n] = new THREE.Bone();
    for (const plan of PLANS) {
      expect(() => animate({}, plan, reactionPose('idle', 0), 1, null)).not.toThrow();
      expect(() => animate(full, plan, reactionPose('special', 0.3), 2.5, plan === 'bird' ? 'bird' : 'dragon')).not.toThrow();
      for (const b of Object.values(full)) {
        expect(Number.isFinite(b.rotation.x + b.rotation.y + b.rotation.z)).toBe(true);
        expect(Number.isFinite(b.scale.x + b.scale.y + b.scale.z)).toBe(true);
      }
    }
  });

  it('flaps bird wings faster and wider than dragon wings', () => {
    const w = { wingL: new THREE.Bone() };
    let birdMax = 0, dragonMax = 0;
    for (let t = 0; t < 3; t += 0.01) {
      animate(w, 'bird', reactionPose('idle', 0), t, 'bird');
      birdMax = Math.max(birdMax, Math.abs(w.wingL.rotation.z));
      animate(w, 'biped', reactionPose('idle', 0), t, 'dragon');
      dragonMax = Math.max(dragonMax, Math.abs(w.wingL.rotation.z));
    }
    expect(birdMax).toBeGreaterThan(dragonMax * 2);
  });
});
