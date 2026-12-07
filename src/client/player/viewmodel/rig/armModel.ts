import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { RigMaterials } from "./rigMaterials";

export const UPPER_LEN = 0.31;
export const FORE_LEN = 0.29;

/** One arm: groups positioned by IK each frame, plus its fixed shoulder and elbow pole. */
export interface ArmParts {
  shoulder: THREE.Vector3;
  upper: THREE.Group;
  fore: THREE.Group;
  hand: THREE.Group;
  pole: THREE.Vector3;
  side: 1 | -1;
}

/** Suit sleeve, cuff, glove with curled fingers (and wrist computer on the left arm). */
export function buildArm(parent: THREE.Object3D, side: 1 | -1, m: RigMaterials): ArmParts {
  const upper = new THREE.Group();
  const fore = new THREE.Group();
  const hand = new THREE.Group();
  parent.add(upper, fore, hand);

  // Upper arm: padded sleeve along +Y.
  const ua = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, UPPER_LEN - 0.05, 6, 14), m.suit);
  ua.position.y = UPPER_LEN / 2;
  upper.add(ua);
  const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), m.suitDark);
  pauldron.position.y = 0.02;
  pauldron.scale.set(1, 0.8, 1);
  upper.add(pauldron);

  // Forearm: sleeve, padded panel and cuff ring at the wrist.
  const fa = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, FORE_LEN - 0.07, 6, 14), m.suit);
  fa.position.y = FORE_LEN / 2 - 0.01;
  fore.add(fa);
  const panel = new THREE.Mesh(new RoundedBoxGeometry(0.05, FORE_LEN * 0.55, 0.035, 2, 0.012), m.suitDark);
  panel.position.set(0.035 * side, FORE_LEN * 0.45, 0.02);
  fore.add(panel);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.05, 0.06, 16), m.suitDark);
  cuff.position.y = FORE_LEN - 0.03;
  fore.add(cuff);
  if (side === -1) {
    // Wrist computer on the left arm.
    const dev = new THREE.Mesh(new RoundedBoxGeometry(0.075, 0.09, 0.03, 2, 0.008), m.suitDark);
    dev.position.set(0, FORE_LEN * 0.62, 0.052);
    fore.add(dev);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.058, 0.07), m.screen);
    screen.position.set(0, FORE_LEN * 0.62, 0.068);
    fore.add(screen);
  }

  // Hand (local frame: handle runs along +Y through origin, back of hand toward +X*side).
  const palm = new THREE.Mesh(new RoundedBoxGeometry(0.04, 0.1, 0.085, 3, 0.016), m.glove);
  palm.position.set(0.04 * side, 0, 0.012);
  hand.add(palm);
  const knuckle = new THREE.Mesh(new RoundedBoxGeometry(0.018, 0.085, 0.04, 2, 0.007), m.glovePad);
  knuckle.position.set(0.058 * side, 0.002, -0.02);
  hand.add(knuckle);
  for (let i = 0; i < 4; i++) {
    const arc = 3.6 - i * 0.12;
    const f = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0115 - i * 0.0007, 8, 12, arc), m.glove);
    f.rotation.set(Math.PI / 2, 0, side === 1 ? -0.3 : Math.PI + 0.3 - (arc - Math.PI));
    f.position.y = 0.036 - i * 0.024;
    hand.add(f);
  }
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.05, 4, 8), m.glove);
  thumb.position.set(-0.008 * side, 0.05, 0.032);
  thumb.rotation.set(0.5, 0, 0.9 * side);
  hand.add(thumb);
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.05, 14), m.glove);
  wrist.position.set(0.045 * side, -0.01, 0.06);
  wrist.rotation.set(Math.PI / 2 - 0.3, 0, 0);
  hand.add(wrist);

  return {
    shoulder: new THREE.Vector3(0.21 * side, -0.3, 0.16),
    upper,
    fore,
    hand,
    pole: new THREE.Vector3(0.9 * side, -1, 0.35).normalize(),
    side,
  };
}
