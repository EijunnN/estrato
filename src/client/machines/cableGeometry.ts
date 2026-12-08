import * as THREE from "three";

const _m = new THREE.Vector3();

/** A cable hanging between two points: a catenary-like sag that grows with the span. */
export function hangCable(a: THREE.Vector3, b: THREE.Vector3, radius = 0.03): THREE.TubeGeometry {
  const sag = 0.25 + a.distanceTo(b) * 0.06;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 16; i++) {
    const k = i / 16;
    pts.push(
      _m
        .lerpVectors(a, b, k)
        .clone()
        .setY(_m.y - sag * 4 * k * (1 - k)),
    );
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, radius, 6);
}
