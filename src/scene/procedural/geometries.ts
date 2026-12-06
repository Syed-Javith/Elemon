import * as THREE from 'three';

// Shared geometries: every procedural creature reuses these and scales per mesh.
export const GEO = {
  sphere: new THREE.SphereGeometry(1, 32, 20),
  hemi: new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
  cone: new THREE.ConeGeometry(1, 1, 18),
  capsule: new THREE.CapsuleGeometry(1, 1, 6, 14),
  cylinder: new THREE.CylinderGeometry(1, 1, 1, 20),
  dodeca: new THREE.DodecahedronGeometry(1, 0),
  torus: new THREE.TorusGeometry(1, 0.12, 10, 32),
  wing: (() => {
    // Membrane wing in the XY plane, root at origin, extending along -X... mirrored per side.
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(1.0, 0.55);
    s.quadraticCurveTo(1.15, 0.2, 1.05, -0.05);
    s.quadraticCurveTo(0.85, -0.05, 0.78, -0.25);
    s.quadraticCurveTo(0.6, -0.2, 0.52, -0.38);
    s.quadraticCurveTo(0.35, -0.3, 0.25, -0.42);
    s.quadraticCurveTo(0.15, -0.2, 0, 0);
    return new THREE.ShapeGeometry(s, 12);
  })(),
  feather: (() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.quadraticCurveTo(0.45, 0.25, 0.9, 0.05);
    s.quadraticCurveTo(0.5, -0.15, 0, 0);
    return new THREE.ShapeGeometry(s, 8);
  })(),
};
