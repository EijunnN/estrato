import * as THREE from "three";
import { type ArmParts, FORE_LEN, UPPER_LEN } from "./armModel";

const UP = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _elbow = new THREE.Vector3();
const _seg = new THREE.Vector3();

/**
 * Analytic two-bone IK: place upper arm + forearm so the wrist reaches `target`,
 * with the elbow bent toward the arm's pole vector. Stretches the forearm a
 * little if the target is out of reach so the glove never detaches.
 */
export function solveArm(arm: ArmParts, target: THREE.Vector3) {
  const S = arm.shoulder;
  const a = UPPER_LEN;
  const b = FORE_LEN;
  _dir.copy(target).sub(S);
  let d = _dir.length();
  _dir.divideScalar(d || 1);
  d = Math.min(d, a + b - 1e-4);
  const cosA = THREE.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  const sinA = Math.sqrt(1 - cosA * cosA);
  _pole.copy(arm.pole).addScaledVector(_dir, -arm.pole.dot(_dir)).normalize();
  _elbow
    .copy(S)
    .addScaledVector(_dir, a * cosA)
    .addScaledVector(_pole, a * sinA);

  arm.upper.position.copy(S);
  arm.upper.quaternion.setFromUnitVectors(UP, _seg.copy(_elbow).sub(S).normalize());
  _seg.copy(target).sub(_elbow);
  const foreLen = _seg.length();
  arm.fore.position.copy(_elbow);
  arm.fore.quaternion.setFromUnitVectors(UP, _seg.normalize());
  arm.fore.scale.set(1, Math.max(1, foreLen / b), 1);
}
