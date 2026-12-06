// Renders a code-sculpted creature from its SculptSpec: one skinned body mesh, eyes with blinking lids,
// and accessories (tail flames, sparks, ghost aura), animated procedurally on gameClock so it obeys
// hit-stop. Reacts to the same battle anims as GLB models.
import { memo, use, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getSpecies, speciesHeight } from '../../data/species';
import { gameClock } from '../../store/cameraStore';
import type { AnimName } from '../../store/fxStore';
import { animate, reactionPose } from './animators';
import { loadSculpt } from './loadSculpt';
import {
  createAuraMaterial,
  createBodyMaterial,
  createEyeMaterial,
  createFlameMaterial,
  createLidMaterial,
  createSparkMaterial,
  getEyeGeometry,
  getFlameGeometry,
  getLidGeometry,
  updateSparkGeometry,
  type BodyMaterial,
} from './materials';
import type { SculptMesh, V3 } from './sdf';
import { getSculptSpec } from './specs';
import type { SculptSpec } from './types';

type AnimRef = React.RefObject<{ name: AnimName; t: number }>;

// Shared geometry per generated mesh (instances own skeletons and materials).
const geoCache = new WeakMap<SculptMesh, THREE.BufferGeometry>();
function geometryFor(m: SculptMesh): THREE.BufferGeometry {
  let g = geoCache.get(m);
  if (g) return g;
  g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(m.normals, 3));
  g.setAttribute('color', new THREE.BufferAttribute(m.colors, 3));
  g.setAttribute('aRough', new THREE.BufferAttribute(m.rough, 1));
  g.setAttribute('aGlow', new THREE.BufferAttribute(m.glow, 1));
  g.setAttribute('aSurfA', new THREE.BufferAttribute(m.surfA, 3));
  g.setAttribute('aSurfB', new THREE.BufferAttribute(m.surfB, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(m.skinIndex, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(m.skinWeight, 4));
  g.setIndex(new THREE.BufferAttribute(m.index, 1));
  g.computeBoundingSphere();
  if (g.boundingSphere) g.boundingSphere.radius *= 1.3; // room for posing
  geoCache.set(m, g);
  return g;
}

const OPEN_LID = -0.42;
const CLOSED_LID = 1.3;
const HOVER_LIFT = 0.4; // matches the +0.4 hover allowance in baseSpeciesHeight

interface Rig {
  group: THREE.Group;
  bones: Record<string, THREE.Bone>;
  lids: THREE.Mesh[];
  flames: THREE.Group[];
  fxMats: THREE.ShaderMaterial[];
  sparks: { geo: THREE.BufferGeometry; radius: number; mat: THREE.LineBasicMaterial }[];
  bodyMat: BodyMaterial;
  disposables: { dispose(): void }[];
}

function buildRig(m: SculptMesh, spec: SculptSpec): Rig {
  const bodyMat = createBodyMaterial(spec.material);
  const body = new THREE.SkinnedMesh(geometryFor(m), bodyMat);
  body.castShadow = true;
  body.receiveShadow = !spec.material.ghost;

  // Bones: rest positions are absolute in the sculpt, local to the parent here.
  const list = m.bones.map((b) => {
    const bone = new THREE.Bone();
    bone.name = b.name;
    return bone;
  });
  m.bones.forEach((b, i) => {
    const pp: V3 = b.parent >= 0 ? m.bones[b.parent].pos : [0, 0, 0];
    list[i].position.set(b.pos[0] - pp[0], b.pos[1] - pp[1], b.pos[2] - pp[2]);
    if (b.parent >= 0) list[b.parent].add(list[i]);
  });
  list.filter((_, i) => m.bones[i].parent < 0).forEach((r) => body.add(r));
  body.updateMatrixWorld(true);
  body.bind(new THREE.Skeleton(list));
  const bones = Object.fromEntries(list.map((b) => [b.name, b])) as Record<string, THREE.Bone>;
  const restOf = (name: string): V3 => m.bones.find((b) => b.name === name)?.pos ?? [0, 0, 0];
  const attach = (bone: string, pos: V3, obj: THREE.Object3D) => {
    const rp = restOf(bone);
    obj.position.set(pos[0] - rp[0], pos[1] - rp[1], pos[2] - rp[2]);
    (bones[bone] ?? body).add(obj);
  };

  const disposables: { dispose(): void }[] = [bodyMat];
  // Eyes and lids, parented to their bone so they follow the head.
  const eyeMat = createEyeMaterial(spec.iris);
  const lidMat = createLidMaterial(spec.lidColor);
  disposables.push(eyeMat, lidMat);
  const lids: THREE.Mesh[] = [];
  for (const a of spec.eyes) {
    const pivot = new THREE.Group();
    pivot.rotation.set(a.pitch, a.yaw, 0, 'YXZ');
    const eye = new THREE.Mesh(getEyeGeometry(a.radius), eyeMat);
    eye.position.z = 0.003;
    const lid = new THREE.Mesh(getLidGeometry(a.radius), lidMat);
    lid.rotation.x = OPEN_LID;
    pivot.add(eye, lid);
    attach(a.bone, a.pos, pivot);
    lids.push(lid);
  }

  const flames: THREE.Group[] = [];
  const fxMats: THREE.ShaderMaterial[] = [];
  const sparks: Rig['sparks'] = [];
  for (const acc of spec.accessories) {
    if (acc.type === 'flame') {
      const mats = [createFlameMaterial('#ff9a2e', '#ff2a00', '#ff5a10', 1.9), createFlameMaterial('#ffe9a0', '#ff9d1f', '#ffc04a', 2.0)];
      const g = new THREE.Group();
      const outer = new THREE.Mesh(getFlameGeometry(), mats[0]);
      const inner = new THREE.Mesh(getFlameGeometry(), mats[1]);
      inner.scale.setScalar(0.58);
      inner.position.y = -0.005;
      outer.renderOrder = inner.renderOrder = 2;
      g.add(outer, inner);
      g.scale.setScalar(acc.scale ?? 1.35);
      attach(acc.bone, acc.pos, g);
      flames.push(g);
      fxMats.push(...mats);
    } else if (acc.type === 'sparks') {
      const geo = new THREE.BufferGeometry();
      updateSparkGeometry(geo, acc.radius, 1);
      const mat = createSparkMaterial(acc.color);
      const lines = new THREE.LineSegments(geo, mat);
      lines.renderOrder = 2;
      attach(acc.bone, acc.pos, lines);
      sparks.push({ geo, radius: acc.radius, mat });
      disposables.push(geo, mat);
    } else {
      const mat = createAuraMaterial(acc.color);
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(acc.radius, 32, 20), mat);
      mesh.renderOrder = 1;
      attach(acc.bone, acc.pos, mesh);
      fxMats.push(mat);
      disposables.push(mesh.geometry);
    }
  }
  disposables.push(...fxMats);

  const group = new THREE.Group();
  group.add(body);
  return { group, bones, lids, flames, fxMats, sparks, bodyMat, disposables };
}

const tmpQ = new THREE.Quaternion();
const bump = (x: number) => (x <= 0 || x >= 1 ? 0 : Math.sin(x * Math.PI));

function SculptRig({ mesh, spec, speciesId, animRef, seed }: { mesh: SculptMesh; spec: SculptSpec; speciesId: string; animRef: AnimRef; seed: number }) {
  const rig = useMemo(() => buildRig(mesh, spec), [mesh, spec]);
  const blink = useRef({ next: 1.5 + seed, start: -10 });
  const lastSpark = useRef(0);
  const phase = seed * 1.37;
  const hover = !!getSpecies(speciesId).look.hover;
  const inner = useRef<THREE.Group>(null);
  const flapping = rig.bones.wingL ? (spec.plan === 'bird' ? 'bird' : 'dragon') : null;

  const { scale, lift } = useMemo(() => {
    const h = mesh.bounds.max[1] - mesh.bounds.min[1];
    const target = hover ? Math.max(0.2, speciesHeight(speciesId) - HOVER_LIFT) : speciesHeight(speciesId);
    const s = target / h;
    return { scale: s, lift: -mesh.bounds.min[1] * s };
  }, [mesh, speciesId, hover]);

  useEffect(() => () => rig.disposables.forEach((d) => d.dispose()), [rig]);

  useFrame(() => {
    const t = gameClock.t + phase;
    const a = animRef.current;
    const r = reactionPose(a ? a.name : 'idle', a ? gameClock.t - a.t : 99);
    animate(rig.bones, spec.plan, r, t, flapping);

    if (inner.current) inner.current.position.y = hover ? HOVER_LIFT * 0.75 + Math.sin(t * 2.2) * 0.08 : 0;

    // blinking
    const bl = blink.current;
    if (t > bl.next) {
      bl.start = t;
      bl.next = t + 2.2 + ((((Math.sin(t * 12.9898 + seed) * 43758.5453) % 1) + 1) % 1) * 3.2;
    }
    const blinkAmt = Math.max(r.eyesClosed, bump((t - bl.start) / 0.16));
    for (const lid of rig.lids) lid.rotation.x = OPEN_LID + (CLOSED_LID - OPEN_LID) * blinkAmt;

    // flames stay upright in world space; every effect follows the body's fade
    for (const f of rig.flames) if (f.parent) f.quaternion.copy(f.parent.getWorldQuaternion(tmpQ).invert());
    const op = rig.bodyMat.opacity;
    for (const fm of rig.fxMats) {
      fm.uniforms.uTime.value = t;
      fm.uniforms.uOpacity.value = op;
    }
    if (t - lastSpark.current > 0.07) {
      lastSpark.current = t;
      for (const s of rig.sparks) {
        updateSparkGeometry(s.geo, s.radius, t * 1000 + seed);
        s.mat.opacity = op * (0.5 + 0.5 * Math.abs(Math.sin(t * 31)));
      }
    }
    rig.bodyMat.userData.uniforms.uTime.value = t;
  });

  return (
    <group scale={scale} position-y={lift}>
      <group ref={inner}>
        <primitive object={rig.group} />
      </group>
    </group>
  );
}

/** Suspends until the sculpt is generated (the caller shows the primitive creature meanwhile). */
export const SculptedCreature = memo(function SculptedCreature({ speciesId, animRef, seed }: { speciesId: string; animRef: AnimRef; seed: number }) {
  const mesh = use(loadSculpt(speciesId));
  const spec = getSculptSpec(speciesId);
  return <SculptRig mesh={mesh} spec={spec} speciesId={speciesId} animRef={animRef} seed={seed} />;
});
