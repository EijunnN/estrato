import * as THREE from "three";
import { cablePoint } from "../../shared/cables/catenary";

/** A cable hanging between two points: a catenary-like sag that grows with the span (the curve the zipline rides). */
export function hangCable(a: THREE.Vector3, b: THREE.Vector3, radius = 0.03): THREE.TubeGeometry {
  const steps = Math.min(48, Math.max(16, Math.round(a.distanceTo(b) / 3)));
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= steps; i++) pts.push(cablePoint(a, b, i / steps, new THREE.Vector3()));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps * 2, radius, 6);
}
