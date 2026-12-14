import * as THREE from "three";
import { createSuitMaterial } from "../../character/suitMaterial";
import { WristScreen } from "../../character/WristScreen";
import { itemGeometry, itemMaterial } from "../../items/itemLibrary";
import { type ArmParts, buildArm, FORE_LEN } from "./rig/armModel";
import { buildTool, TOOL } from "./rig/toolModel";
import { solveArm } from "./rig/twoBoneIK";

export { TOOL } from "./rig/toolModel";
export { viewModelMaterial } from "./rig/viewModelMaterial";

const UP = new THREE.Vector3(0, 1, 0);
/** Left wrist position while reading the wrist computer (camera space). */
const MENU_WRIST = new THREE.Vector3(-0.1, -0.21, -0.36);
/** Where the left hand rests (low, out of view) while the right hand carries the tool alone. */
const LEFT_FREE = new THREE.Vector3(-0.3, -0.8, -0.28);
const LEFT_FREE_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, 0.3, 0.4));
/** Cuffs hang straight below the zipline's bar (tipped a little away, so the eye sees the gloves, not into the cuffs). */
const HANG_FORE = new THREE.Vector3(0, -0.96, -0.28).normalize();
/** Hand relative to the forearm with a straight wrist. */
const HAND_IN_FORE = new THREE.Quaternion()
  .setFromAxisAngle(UP, Math.PI / 2)
  .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
const _axis = new THREE.Vector3();
const _face = new THREE.Vector3();
const _eye = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();
const _m = new THREE.Matrix4();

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
  /** 0..1 hands closed over the zipline's bar overhead. */
  hangT = 0;
  /** 0..1 left hand on the foregrip (swinging, inspecting); otherwise it hangs low and the right hand carries the tool. */
  leftT = 1;
  private readonly arms: ArmParts[];
  private readonly gripPos = new THREE.Vector3();
  private readonly wrist = new THREE.Vector3();
  private readonly gripQ = new THREE.Quaternion();
  private readonly twist = new THREE.Quaternion();
  /** The pick's meshes, and the zipline held instead of it while hanging from a cable (built on first use). */
  private readonly pick: THREE.Object3D[];
  private zip: THREE.Mesh | null = null;
  private zipline = false;
  private put = false;

  constructor(hue: number) {
    this.root.add(this.pivot);
    this.pivot.add(this.tool);
    const suit = createSuitMaterial(hue, true);
    buildTool(this.tool, suit);
    this.pick = [...this.tool.children];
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

  /** Whether the rig is drawn at all (not at the wheel, not on a console). What it shows is `stow` and `hold`. */
  setVisible(v: boolean) {
    this.root.visible = v;
  }

  /** True while the pick is put away: it and the right arm stay out of view whoever shows the rig. */
  get stowed() {
    return this.put;
  }

  /** Put the pick away with the arm that carries it (H), or bring them back. The left arm still reads the wrist. */
  stow(away: boolean) {
    this.put = away;
    this.dress();
  }

  /**
   * Hold the zipline (its bar between the grips, pulleys up) instead of the pick, or put the pick back. Overhead the
   * sleeves would cross the whole view, so only the gloves show while hanging.
   */
  hold(zipline: boolean) {
    const geometry = zipline && !this.zip ? itemGeometry("zipline") : null;
    if (geometry) {
      this.zip = new THREE.Mesh(geometry, itemMaterial());
      this.zip.rotation.z = -Math.PI / 2;
      this.zip.position.set(-0.05, 0.23, 0);
      this.zip.frustumCulled = false;
      this.tool.add(this.zip);
    }
    this.zipline = zipline;
    this.dress();
  }

  /** One place decides what is seen: both hands on the zipline's bar, else the pick in hand unless it is put away. */
  private dress() {
    for (const o of this.pick) o.visible = !this.zipline && !this.put;
    for (const arm of this.arms) {
      const away = this.put && !this.zipline && arm.side === 1;
      arm.upper.visible = arm.fore.visible = !this.zipline && !away;
      arm.hand.visible = !away;
    }
    if (this.zip) this.zip.visible = this.zipline;
  }

  /** Solve both arms onto the tool's current pose. Call after animating `tool`. */
  solve() {
    this.tool.updateMatrix();
    for (const arm of this.arms) {
      const grip = arm.side === 1 ? TOOL.GRIP_R : TOOL.GRIP_L;
      // Hand on the grip, oriented with the handle; left hand wraps from the other side.
      this.gripPos.copy(grip).applyMatrix4(this.tool.matrix);
      const yaw = arm.side === -1 ? Math.PI * 0.85 : -0.25;
      this.gripQ.copy(this.tool.quaternion);
      if (arm.side === 1) this.gripQ.multiply(TOOL.GRIP_R_Q);
      this.gripQ.multiply(this.twist.setFromAxisAngle(UP, yaw));
      if (this.hangT > 0.001) this.gripQ.slerp(this.hangGrip(arm.side), this.hangT);
      const free = arm.side === -1 ? 1 - Math.max(this.leftT, this.hangT) : 0;
      if (free > 0.001) {
        this.gripPos.lerp(LEFT_FREE, free);
        this.gripQ.slerp(LEFT_FREE_Q, free);
      }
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

  /**
   * A hand closed over the zipline's bar: an overhand grip, fingers over the top, the back of the glove toward the eye
   * and the cuff hanging down, so no glove pokes at the camera.
   */
  private hangGrip(side: 1 | -1): THREE.Quaternion {
    _y.set(0, side, 0).applyQuaternion(this.tool.quaternion); // along the bar, toward the other hand
    _z.copy(HANG_FORE).addScaledVector(_y, -HANG_FORE.dot(_y)).normalize();
    _x.crossVectors(_y, _z);
    return _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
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
