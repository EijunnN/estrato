import * as THREE from "three";
import { type ArmParts, buildArm } from "./rig/armModel";
import { createRigMaterials } from "./rig/rigMaterials";
import { buildTool, TOOL } from "./rig/toolModel";
import { solveArm } from "./rig/twoBoneIK";

export { TOOL } from "./rig/toolModel";
export { viewModelMaterial } from "./rig/viewModelMaterial";

const UP = new THREE.Vector3(0, 1, 0);

/**
 * Procedural first-person rig: two arms (suit sleeves + gloves) solved with
 * analytic two-bone IK onto grip points of a held tool. Animation code only
 * drives the tool pose; hands, elbows and shoulders follow naturally.
 */
export class ViewModel {
  /** Attach to camera. */
  readonly root = new THREE.Group();
  /** Receives sway/bob/landing offsets. */
  readonly pivot = new THREE.Group();
  /** Animated by ViewModelAnimator. */
  readonly tool = new THREE.Group();
  private readonly arms: ArmParts[];
  private readonly gripPos = new THREE.Vector3();
  private readonly wrist = new THREE.Vector3();
  private readonly gripQ = new THREE.Quaternion();
  private readonly twist = new THREE.Quaternion();

  constructor(hue: number) {
    this.root.add(this.pivot);
    this.pivot.add(this.tool);
    const mats = createRigMaterials(hue);
    buildTool(this.tool, mats);
    this.arms = [buildArm(this.pivot, 1, mats), buildArm(this.pivot, -1, mats)];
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
      solveArm(arm, this.wrist);
    }
  }
}
