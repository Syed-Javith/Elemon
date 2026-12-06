import { afterEach, describe, expect, it, vi } from 'vitest';
import { AnimationClip, Bone, Group, VectorKeyframeTrack } from 'three';
import { baseSpeciesHeight, speciesHeight } from '../data/species';
import {
  clipForAnim,
  computeModelTransform,
  findRootBoneName,
  getModelConfig,
  getModelRegistryState,
  loadModelRegistry,
  lockRootMotion,
  markModelFailed,
  MANIFEST_URL,
  parseManifest,
  resetModelRegistry,
  resolveClip,
  resolveClips,
  resolveModelUrl,
  setModelPreloader,
  type ClipKey,
} from '../scene/modelRegistry';

const okJson = (body: unknown) => async () => ({ ok: true, status: 200, json: async () => body });

afterEach(() => {
  resetModelRegistry();
  vi.restoreAllMocks();
});

describe('manifest parsing', () => {
  it('accepts the legacy string format', () => {
    const { models, warnings } = parseManifest({ _comment: 'x', models: { emberkit: 'emberkit.glb' } });
    expect(warnings).toEqual([]);
    expect(models.emberkit).toMatchObject({
      speciesId: 'emberkit',
      file: 'emberkit.glb',
      url: resolveModelUrl('emberkit.glb'),
      rotationY: 0,
      offset: [0, 0, 0],
      clips: {},
      rootMotion: false,
    });
    expect(models.emberkit.height).toBeUndefined();
  });

  it('accepts the object format with every field', () => {
    const { models, warnings } = parseManifest({
      models: {
        blazefang: {
          file: 'sub/blazefang.gltf',
          rotationY: Math.PI,
          height: 1.9,
          offset: [0, 0.05, -0.1],
          clips: { idle: 'Idle_Loop', attack: 'Bite', special: 'Roar', hit: 'Hurt', faint: 'Death', enter: 'Spawn' },
          rootMotion: true,
        },
      },
    });
    expect(warnings).toEqual([]);
    const c = models.blazefang;
    expect(c.url).toBe(resolveModelUrl('sub/blazefang.gltf'));
    expect(c.rotationY).toBeCloseTo(Math.PI);
    expect(c.height).toBe(1.9);
    expect(c.offset).toEqual([0, 0.05, -0.1]);
    expect(c.clips).toEqual({ idle: 'Idle_Loop', attack: 'Bite', special: 'Roar', hit: 'Hurt', faint: 'Death', enter: 'Spawn' });
    expect(c.rootMotion).toBe(true);
  });

  it('mixes both formats', () => {
    const { models } = parseManifest({ models: { emberkit: 'a.glb', drizzlet: { file: 'b.glb' } } });
    expect(Object.keys(models).sort()).toEqual(['drizzlet', 'emberkit']);
  });

  it('handles a missing or empty manifest', () => {
    expect(parseManifest({})).toEqual({ models: {}, warnings: [] });
    expect(parseManifest({ models: {} })).toEqual({ models: {}, warnings: [] });
    expect(parseManifest(null).warnings).toHaveLength(1);
    expect(parseManifest({ models: [] }).warnings).toHaveLength(1);
  });

  it('skips invalid entries and unknown species', () => {
    const { models, warnings } = parseManifest({
      models: {
        emberkit: 'emberkit.png',
        drizzlet: { height: 2 },
        sproutling: 42,
        gnawrat: '',
        notamon: 'x.glb',
        _note: 'ignored silently',
        sparkit: 'ok.glb',
      },
    });
    expect(Object.keys(models)).toEqual(['sparkit']);
    expect(warnings).toHaveLength(5);
  });

  it('drops invalid optional fields but keeps the entry', () => {
    const { models, warnings } = parseManifest({
      models: {
        emberkit: {
          file: 'e.glb',
          rotationY: '90',
          height: -1,
          offset: [0, 1],
          clips: { idle: 'Idle', jump: 'Jump', hit: '' },
          rootMotion: 'yes',
          scale: 2,
        },
      },
    });
    const c = models.emberkit;
    expect(c).toBeDefined();
    expect(c.rotationY).toBe(0);
    expect(c.height).toBeUndefined();
    expect(c.offset).toEqual([0, 0, 0]);
    expect(c.clips).toEqual({ idle: 'Idle' });
    expect(c.rootMotion).toBe(false);
    expect(warnings).toHaveLength(7);
  });

  it('resolves URLs relative to the models folder', () => {
    expect(resolveModelUrl('a.glb')).toMatch(/models\/a\.glb$/);
    expect(resolveModelUrl('./a.glb')).toMatch(/models\/a\.glb$/);
    expect(resolveModelUrl('/cdn/a.glb')).toBe('/cdn/a.glb');
    expect(resolveModelUrl('https://x.test/a.glb')).toBe('https://x.test/a.glb');
  });
});

describe('registry loading', () => {
  it('fetches the manifest once and shares the promise', async () => {
    const fetcher = vi.fn(okJson({ models: { emberkit: 'emberkit.glb' } }));
    const [a, b] = await Promise.all([loadModelRegistry(fetcher), loadModelRegistry(fetcher)]);
    await loadModelRegistry(fetcher);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith(MANIFEST_URL);
    expect(a).toBe(b);
    expect(getModelConfig('emberkit')?.file).toBe('emberkit.glb');
    expect(getModelConfig('drizzlet')).toBeNull();
  });

  it('falls back to an empty registry on 404, bad JSON or network errors', async () => {
    await loadModelRegistry(async () => ({ ok: false, status: 404, json: async () => ({}) }));
    expect(getModelRegistryState()).toMatchObject({ status: 'ready', models: {}, warnings: [] });

    resetModelRegistry();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await loadModelRegistry(async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('bad'); } }));
    expect(getModelRegistryState().status).toBe('ready');
    expect(getModelRegistryState().warnings).toHaveLength(1);

    resetModelRegistry();
    await loadModelRegistry(async () => { throw new Error('offline'); });
    expect(getModelRegistryState().models).toEqual({});
  });

  it('applies and removes height overrides', async () => {
    const base = baseSpeciesHeight('emberkit');
    await loadModelRegistry(okJson({ models: { emberkit: { file: 'e.glb', height: 2.5 } } }));
    expect(speciesHeight('emberkit')).toBe(2.5);
    markModelFailed('emberkit');
    expect(getModelConfig('emberkit')).toBeNull();
    expect(speciesHeight('emberkit')).toBe(base);
  });

  it('preloads each model URL exactly once', async () => {
    const pre = vi.fn();
    await loadModelRegistry(okJson({ models: { emberkit: 'shared.glb', drizzlet: 'shared.glb', sproutling: 's.glb' } }));
    setModelPreloader(pre);
    setModelPreloader(pre);
    expect(pre).toHaveBeenCalledTimes(2);
  });
});

describe('clip resolution', () => {
  it('prefers explicit names, case-insensitively', () => {
    const names = ['Armature|Idle', 'Armature|Chomp', 'attack'];
    expect(resolveClip(names, 'attack', 'Armature|Chomp')).toBe('Armature|Chomp');
    expect(resolveClip(names, 'attack', 'armature|chomp')).toBe('Armature|Chomp');
    // An explicit name that doesn't exist falls back to matching.
    expect(resolveClip(names, 'attack', 'Missing')).toBe('attack');
  });

  it('matches by pattern and prefers an exact key name', () => {
    expect(resolveClip(['Run', 'Idle_Breathing', 'Idle'], 'idle')).toBe('Idle');
    expect(resolveClip(['Run', 'Breathing'], 'idle')).toBe('Breathing');
    expect(resolveClip(['Run'], 'idle')).toBeNull();
    expect(resolveClip(['Death_A'], 'faint')).toBe('Death_A');
    expect(resolveClip(['Spawn'], 'enter')).toBe('Spawn');
  });

  it('does not confuse attack and special', () => {
    const names = ['Idle', 'SpecialAttack', 'Bite'];
    expect(resolveClip(names, 'attack')).toBe('Bite');
    expect(resolveClip(names, 'special')).toBe('SpecialAttack');
    // With only a special clip, attack resolves to nothing (the controller substitutes).
    expect(resolveClip(['Idle', 'Cast_Spell'], 'attack')).toBeNull();
  });

  it('keeps idle and hit from stealing other clips', () => {
    expect(resolveClip(['AttackIdle', 'Stand'], 'idle')).toBe('Stand');
    expect(resolveClip(['HitDie'], 'hit')).toBeNull();
    expect(resolveClip(['HitDie'], 'faint')).toBe('HitDie');
  });

  it('resolves all keys and respects explicit assignments', () => {
    const names = ['Idle', 'Bite', 'Roar', 'Hurt', 'Death', 'Spawn'];
    const r = resolveClips(names, { special: 'Roar', attack: 'Bite' });
    expect(r).toEqual({ idle: 'Idle', attack: 'Bite', special: 'Roar', hit: 'Hurt', faint: 'Death', enter: 'Spawn' });
    // A clip explicitly assigned to one key is not reused by another's pattern match.
    expect(resolveClips(['Idle', 'Bite_Attack'], { special: 'Bite_Attack' })).toMatchObject({ attack: null, special: 'Bite_Attack' });
  });

  it('maps battle animations to clips with substitutes', () => {
    const only = (...ks: ClipKey[]) => (k: ClipKey) => ks.includes(k);
    expect(clipForAnim('attack', only('attack', 'special'))).toBe('attack');
    expect(clipForAnim('special', only('attack', 'special'))).toBe('special');
    expect(clipForAnim('special', only('attack'))).toBe('attack');
    expect(clipForAnim('attack', only('special'))).toBe('special');
    expect(clipForAnim('hit', only('idle'))).toBeNull();
    expect(clipForAnim('buff', only('idle', 'attack'))).toBeNull();
    expect(clipForAnim('dodge', only('idle'))).toBeNull();
  });
});

describe('transform config', () => {
  it('scales to the target height, centres and grounds the model', () => {
    const tf = computeModelTransform({ min: [1, -2, 3], max: [3, 2, 5] }, 2, { rotationY: 0.5, offset: [0, 0.1, 0] });
    expect(tf.scale).toBe(0.5);
    expect(tf.position).toEqual([-1, 1, -2]);
    expect(tf.rotationY).toBe(0.5);
    expect(tf.offset).toEqual([0, 0.1, 0]);
  });

  it('survives degenerate boxes', () => {
    expect(computeModelTransform({ min: [0, 0, 0], max: [0, 0, 0] }, 1.5, { rotationY: 0, offset: [0, 0, 0] }).scale).toBe(1);
  });

  it('locks horizontal root motion without touching the source clip', () => {
    const root = new Group();
    const hips = new Bone();
    hips.name = 'Hips';
    const spine = new Bone();
    spine.name = 'Spine';
    hips.add(spine);
    root.add(hips);
    expect(findRootBoneName(root)).toBe('Hips');

    const track = new VectorKeyframeTrack('Hips.position', [0, 1], [0, 1, 0, 5, 2, 7]);
    const clip = new AnimationClip('Lunge', 1, [track]);
    const locked = lockRootMotion(clip, 'Hips');
    expect(Array.from(locked.tracks[0].values)).toEqual([0, 1, 0, 0, 2, 0]);
    expect(Array.from(clip.tracks[0].values)).toEqual([0, 1, 0, 5, 2, 7]);
    expect(lockRootMotion(clip, null)).toBe(clip);
  });
});
