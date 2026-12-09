import * as THREE from "three";
import { damp } from "../../../shared/util/math";
import type { PlayerController } from "../PlayerController";
import { POSES, type Pose } from "./animation/poses";
import { RigSway } from "./animation/RigSway";
import { ToolActions } from "./animation/ToolActions";
import type { ViewModel } from "./ViewModel";

/**
 * Procedural animation for the first-person rig, composed of layers:
 *   base pose (rest/crouch/sprint blend) → action (ToolActions)
 *   → additive motion (RigSway) → two-bone IK onto the tool (ViewModel.solve).
 */
export class ViewModelAnimator {
  private readonly actions = new ToolActions();
  private readonly sway = new RigSway();
  private readonly base: Pose = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  private sprintBlend = 0;
  private crouchBlend = 0;
  /** 0..1 wrist menu raise (set by the game each frame). */
  menuT = 0;
  /** 0..1 hands raised onto the zipline overhead (set while riding a cable). */
  hangT = 0;

  constructor(
    private readonly vm: ViewModel,
    private readonly player: PlayerController,
  ) {
    this.actions.onVisible = (v) => vm.setVisible(v);
  }

  /** Fired on the exact contact frame of a swing. */
  set onStrike(fn: (() => void) | null) {
    this.actions.onStrike = fn;
  }

  get swinging() {
    return this.actions.state === "swing";
  }

  get holstered() {
    return this.actions.holstered;
  }

  swing() {
    this.actions.swing();
  }

  /** Quick reach-down to pick something up (tool swings aside). */
  grab() {
    if (this.actions.grab()) this.sway.dip(-0.6);
  }

  inspect() {
    this.actions.inspect();
  }

  toggleHolster() {
    this.actions.toggleHolster();
  }

  /** A strike connected with something solid. */
  impact(strength = 1) {
    this.sway.impact(strength);
  }

  onJump() {
    this.sway.dip(-0.35);
  }

  onLand(impact: number) {
    this.sway.dip(-Math.min(impact, 12) * 0.09);
  }

  addLook(dx: number, dy: number) {
    this.sway.addLook(dx, dy);
  }

  update(dt: number) {
    dt = Math.max(0, dt);
    const p = this.player;
    const idle = this.actions.state === "none";
    this.sprintBlend = damp(this.sprintBlend, p.sprinting && p.horizontalSpeed > 5 && idle ? 1 : 0, 9, dt);
    this.crouchBlend = damp(this.crouchBlend, p.crouchT, 10, dt);
    this.base.p.copy(POSES.rest.p).lerp(POSES.crouch.p, this.crouchBlend).lerp(POSES.sprint.p, this.sprintBlend);
    this.base.q.copy(POSES.rest.q).slerp(POSES.crouch.q, this.crouchBlend).slerp(POSES.sprint.q, this.sprintBlend);
    this.base.p.lerp(POSES.menu.p, this.menuT);
    this.base.q.slerp(POSES.menu.q, this.menuT);
    this.base.p.lerp(POSES.hang.p, this.hangT);
    this.base.q.slerp(POSES.hang.q, this.hangT);
    this.vm.menuT = this.menuT;
    this.vm.hangT = this.hangT;
    const twoHands = this.actions.state === "swing" || this.actions.state === "inspect";
    this.vm.leftT = damp(this.vm.leftT, twoHands ? 1 : 0, twoHands ? 16 : 6, dt);

    const pose = this.actions.update(dt, this.base);
    const tool = this.vm.tool;
    tool.position.copy(pose.p);
    tool.quaternion.copy(pose.q);
    this.sway.applyTool(tool, p, this.sprintBlend, this.swinging, dt);
    this.sway.applyPivot(this.vm.pivot, p, dt);
    this.vm.solve();
  }
}
