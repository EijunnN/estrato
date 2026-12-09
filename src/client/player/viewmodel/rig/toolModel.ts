import * as THREE from "three";
import { characterMesh } from "../../../character/characterLibrary";

/** The grip leans back this much about X (pommel toward the wrist); the right hand follows it. */
const GRIP_TILT = -0.12;

/**
 * Local layout of the R·I·G field tool, a kinetic pick-drill modeled in Blender (`fp_tool` in character.glb, see
 * tools/blender/character/tool.py): shaft along +Y, drill blade toward -Z, counterweight toward +Z.
 */
export const TOOL = {
  /** Center of the ergonomic grip (right hand) and its frame relative to the tool. */
  GRIP_R: new THREE.Vector3(0, 0.091, 0.012),
  GRIP_R_Q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), GRIP_TILT),
  /** Foregrip (left hand). */
  GRIP_L: new THREE.Vector3(0, 0.37, 0),
  HEAD_Y: 0.64,
  /** Point used for hit effects (the drill's tip). */
  TIP: new THREE.Vector3(0, 0.59, -0.292),
};

/** Put the tool's mesh into `t` (drawn with the suit material: its strips glow in the player's hue). */
export function buildTool(t: THREE.Group, suit: THREE.Material) {
  t.add(characterMesh("fp_tool", suit));
}
