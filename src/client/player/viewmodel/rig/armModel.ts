import * as THREE from "three";
import { characterMesh } from "../../../character/characterLibrary";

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

/**
 * Sleeve, vambrace and armored glove modeled in Blender (authored for the right
 * arm, mirrored for the left). The left forearm also carries the wrist computer
 * and its live screen.
 */
export function buildArm(parent: THREE.Object3D, side: 1 | -1, suit: THREE.Material, screen: THREE.Material): ArmParts {
  const upper = new THREE.Group();
  const fore = new THREE.Group();
  const hand = new THREE.Group();
  parent.add(upper, fore, hand);
  const left = side === -1;
  upper.add(characterMesh("fp_upper", suit, left));
  fore.add(characterMesh("fp_fore", suit, left));
  hand.add(characterMesh("fp_hand", suit, left));
  if (left) fore.add(characterMesh("fp_device", suit), characterMesh("fp_screen", screen));
  return {
    shoulder: new THREE.Vector3(0.21 * side, -0.3, 0.16),
    upper,
    fore,
    hand,
    pole: new THREE.Vector3(0.9 * side, -1, 0.35).normalize(),
    side,
  };
}
