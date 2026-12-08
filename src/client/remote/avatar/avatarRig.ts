import * as THREE from "three";
import { type CharacterPart, characterMesh } from "../../character/characterLibrary";
import { createSuitMaterial } from "../../character/suitMaterial";

/** Animated pivots of the third-person body. */
export interface AvatarJoints {
  hips: THREE.Group;
  spine: THREE.Group;
  head: THREE.Group;
  shoulderL: THREE.Group;
  shoulderR: THREE.Group;
  elbowL: THREE.Group;
  elbowR: THREE.Group;
  hipL: THREE.Group;
  hipR: THREE.Group;
  kneeL: THREE.Group;
  kneeR: THREE.Group;
}

/**
 * Third-person body: Blender-modeled suit parts (helmet, torso with power pack,
 * armored limbs, wrist computer, pick) hung on a pivot hierarchy the animator
 * drives. Limbs are authored for the right side and mirrored for the left.
 */
export function buildAvatarRig(root: THREE.Group, hue: number): AvatarJoints {
  const g = () => new THREE.Group();
  const j: AvatarJoints = {
    hips: g(),
    spine: g(),
    head: g(),
    shoulderL: g(),
    shoulderR: g(),
    elbowL: g(),
    elbowR: g(),
    hipL: g(),
    hipR: g(),
    kneeL: g(),
    kneeR: g(),
  };
  const suit = createSuitMaterial(hue, false);
  const part = (parent: THREE.Object3D, name: CharacterPart, mirror = false) => {
    const mesh = characterMesh(name, suit, mirror);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  root.add(j.hips);
  j.hips.position.y = 0.98;
  part(j.hips, "tp_pelvis");
  j.hips.add(j.spine);
  j.spine.position.y = 0.08;
  part(j.spine, "tp_torso");
  j.spine.add(j.head);
  j.head.position.y = 0.62;
  part(j.head, "tp_head");

  for (const [sh, el, side] of [
    [j.shoulderL, j.elbowL, -1],
    [j.shoulderR, j.elbowR, 1],
  ] as const) {
    const left = side < 0;
    j.spine.add(sh);
    sh.position.set(0.26 * side, 0.5, 0);
    part(sh, "tp_upperarm", left);
    sh.add(el);
    el.position.y = -0.3;
    part(el, "tp_forearm", left);
    part(el, "tp_hand", left);
  }
  part(j.elbowL, "tp_device");
  const pick = part(j.elbowR, "tp_pick");
  pick.position.set(0, -0.33, 0);
  pick.rotation.x = -Math.PI / 2;

  for (const [hp, kn, side] of [
    [j.hipL, j.kneeL, -1],
    [j.hipR, j.kneeR, 1],
  ] as const) {
    j.hips.add(hp);
    hp.position.set(0.11 * side, -0.05, 0);
    part(hp, "tp_thigh", side < 0);
    hp.add(kn);
    kn.position.y = -0.45;
    part(kn, "tp_shin", side < 0);
  }
  return j;
}
