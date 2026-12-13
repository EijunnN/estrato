import * as THREE from "three";
import { type CharacterPart, characterMesh } from "../../character/characterLibrary";
import { createSuitMaterial } from "../../character/suitMaterial";
import { type AvatarJoints, buildAvatarJoints } from "./avatarJoints";

export type { AvatarJoints } from "./avatarJoints";

const SCREEN = new THREE.PlaneGeometry(0.05, 0.085);
const HALO = new THREE.PlaneGeometry(0.2, 0.26);

/**
 * Third-person body: Blender-modeled suit parts (helmet, torso with power pack, armored limbs, wrist computer) hung
 * on the skeleton the animator drives, the same field tool as in first person (`fp_tool`) in the right fist, and the
 * wrist computer's screen glow. Limbs are authored for the right side and mirrored for the left.
 */
export function buildAvatarRig(root: THREE.Group, hue: number): AvatarJoints {
  const j = buildAvatarJoints(root);
  const suit = createSuitMaterial(hue, false);
  const part = (parent: THREE.Object3D, name: CharacterPart, mirror = false) => {
    const mesh = characterMesh(name, suit, mirror);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  part(j.hips, "tp_pelvis");
  part(j.spine, "tp_torso");
  part(j.head, "tp_head");
  for (const [shoulder, elbow, left] of [
    [j.shoulderL, j.elbowL, true],
    [j.shoulderR, j.elbowR, false],
  ] as const) {
    part(shoulder, "tp_upperarm", left);
    part(elbow, "tp_forearm", left);
    part(elbow, "tp_hand", left);
  }
  part(j.elbowL, "tp_device");
  part(j.tool, "fp_tool");
  for (const [hip, knee, left] of [
    [j.hipL, j.kneeL, true],
    [j.hipR, j.kneeR, false],
  ] as const) {
    part(hip, "tp_thigh", left);
    part(knee, "tp_shin", left);
  }
  // The open terminal: its display lit, and a soft halo teammates can see from afar.
  const glow = (geo: THREE.BufferGeometry, strength: number, opacity: number) =>
    new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color("#58e6ff").multiplyScalar(strength),
        ...{ transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide },
      }),
    );
  const halo = glow(HALO, 1.2, 0.16);
  halo.position.z = 0.012;
  j.screen.add(glow(SCREEN, 3.5, 0.95), halo);
  return j;
}
