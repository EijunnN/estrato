import * as THREE from "three";
import { createSuitMaterial } from "../../character/suitMaterial";
import { WristScreen } from "../../character/WristScreen";
import { itemGeometry, itemMaterial } from "../../items/itemLibrary";
import { type ArmParts, buildArm, FORE_LEN } from "./rig/armModel";
import { createRigMaterials } from "./rig/rigMaterials";
import { buildTool, TOOL } from "./rig/toolModel";
import { solveArm } from "./rig/twoBoneIK";

export { TOOL } from "./rig/toolModel";
export { viewModelMaterial } from "./rig/viewModelMaterial";

const UP = new THREE.Vector3(0, 1, 0);
/** Left wrist position while reading the wrist computer (camera space). */
const MENU_WRIST = new THREE.Vector3(-0.1, -0.21, -0.36);
/** Hand relative to the forearm with a straight wrist. */
const HAND_IN_FORE = new THREE.Quaternion()
  .setFromAxisAngle(UP, Math.PI / 2)
  .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
const _axis = new THREE.Vector3();
const _face = new THREE.Vector3();
const _eye = new THREE.Vector3();
const _q = new THREE.Quaternion();

/**
 * First-person rig: two arms (Blender-modeled suit sleeves, vambraces and
 * gloves, the left one wearing the wrist computer) solved with analytic two-bone
 * IK onto grip points of a held tool. Animation code only drives the tool pose;
 * hands, elbows and shoulders follow naturally.
 */
export class ViewModel {
  /** Attach to camera. */
  readonly root = new THREE.Group();
  /** Receives sway/bob/landing offsets. */
  readonly pivot = new THREE.Group();
  /** Animated by ViewModelAnimator. */
  readonly tool = new THREE.Group();
  /** Live display on the wrist computer. */
  readonly screen = new WristScreen();
  /** The wrist computer's projector lens (the menu's hologram beam starts here). */
  readonly projector = new THREE.Object3D();
  /** 0..1 left arm raised to read the wrist computer. */
  menuT = 0;
  private readonly arms: ArmParts[];
  private readonly gripPos = new THREE.Vector3();
  private readonly wrist = new THREE.Vector3();
  private readonly gripQ = new THREE.Quaternion();
  private readonly twist = new THREE.Quaternion();
  /** The pick's meshes, and the zipline held instead of it while hanging from a cable (built on first use). */
  private readonly pick: THREE.Object3D[];
  private zip: THREE.Mesh | null = null;

  constructor(hue: number) {
    this.root.add(this.pivot);
    this.pivot.add(this.tool);
    const mats = createRigMaterials(hue);
    buildTool(this.tool, mats);
    this.pick = [...this.tool.children];
    const suit = createSuitMaterial(hue, true);
    this.arms = [
      buildArm(this.pivot, 1, suit, this.screen.material),
      buildArm(this.pivot, -1, suit, this.screen.material),
    ];
    this.arms[1]!.fore.add(this.projector);
    this.projector.position.set(0, 0.24, 0.1);
    this.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = false;
      o.receiveShadow = true;
      o.frustumCulled = false;
    });
  }

  setVisible(v: boolean) {
    this.root.visible = v;
  }

  /**
   * Hold the zipline (its bar between the grips, pulleys up) instead of the pick, or put the pick back. Overhead the
   * sleeves would cross the whole view, so only the gloves show while hanging.
   */
  hold(zipline: boolean) {
    if (zipline && !this.zip) {
      const geometry = itemGeometry("zipline");
      if (!geometry) return;
      this.zip = new THREE.Mesh(geometry, itemMaterial());
      this.zip.rotation.z = Math.PI / 2;
      this.zip.position.set(0.05, 0.23, 0);
      this.zip.frustumCulled = false;
      this.tool.add(this.zip);
    }
    for (const o of this.pick) o.visible = !zipline;
    for (const arm of this.arms) arm.upper.visible = arm.fore.visible = !zipline;
    if (this.zip) this.zip.visible = zipline;
  }

  /** Solve both arms onto the tool's current pose. Call after animating `tool`. */
  solve() {
    this.tool.updateMatrix();
    for (const arm of this.arms) {
      const grip = arm.side === 1 ? TOOL.GRIP_R : TOOL.GRIP_L;
      // Hand on the grip, oriented with the handle; left hand wraps from the other side.
      this.gripPos.copy(grip).applyMatrix4(this.tool.matrix);
      const yaw = arm.side === -1 ? Math.PI * 0.85 : -0.25;
      this.gripQ.copy(this.tool.quaternion).multiply(this.twist.setFromAxisAngle(UP, yaw));
      arm.hand.position.copy(this.gripPos);
      arm.hand.quaternion.copy(this.gripQ);
      // Wrist point the forearm should reach (behind the palm).
      this.wrist
        .set(0.045 * arm.side, -0.01, 0.085)
        .applyQuaternion(this.gripQ)
        .add(this.gripPos);
      const raise = arm.side === -1 ? this.menuT : 0;
      if (raise > 0.001) this.wrist.lerp(MENU_WRIST, raise);
      solveArm(arm, this.wrist);
      if (raise > 0.001) this.raise(arm, raise);
    }
  }

  /** Turn the forearm so the wrist computer faces the eye, and straighten the hand. */
  private raise(arm: ArmParts, t: number) {
    const fore = arm.fore;
    _axis.copy(UP).applyQuaternion(fore.quaternion);
    _face.set(0, 0, 1).applyQuaternion(fore.quaternion);
    _eye
      .copy(fore.position)
      .addScaledVector(_axis, 0.17 * fore.scale.y)
      .negate();
    _eye.addScaledVector(_axis, -_eye.dot(_axis)).normalize();
    _face.addScaledVector(_axis, -_face.dot(_axis)).normalize();
    let angle = Math.acos(THREE.MathUtils.clamp(_face.dot(_eye), -1, 1));
    if (_face.cross(_eye).dot(_axis) < 0) angle = -angle;
    fore.quaternion.premultiply(_q.setFromAxisAngle(_axis, angle * t));
    arm.hand.quaternion.slerp(_q.copy(fore.quaternion).multiply(HAND_IN_FORE), t);
    const end = _eye
      .set(0, FORE_LEN * fore.scale.y, 0)
      .applyQuaternion(fore.quaternion)
      .add(fore.position);
    arm.hand.position.copy(end).sub(_face.set(0.045 * arm.side, -0.01, 0.085).applyQuaternion(arm.hand.quaternion));
  }
}
