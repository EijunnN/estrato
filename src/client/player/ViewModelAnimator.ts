import * as THREE from "three";
import { MINING } from "../../shared/constants";
import { clamp, damp } from "../../shared/math";
import type { PlayerController } from "./PlayerController";
import { Spring, Spring3 } from "./Spring";
import type { ViewModel } from "./ViewModel";

interface Pose {
  p: THREE.Vector3;
  q: THREE.Quaternion;
}
const pose = (x: number, y: number, z: number, rx: number, ry: number, rz: number): Pose => ({
  p: new THREE.Vector3(x, y, z),
  q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")),
});

/** Key poses for the held mining pick (camera space). */
const POSES = {
  rest: pose(0.3, -0.5, -0.5, -0.22, 0.12, -0.12),
  sprint: pose(0.2, -0.52, -0.42, -0.85, 0.75, 0.75),
  crouch: pose(0.27, -0.46, -0.5, -0.18, 0.15, -0.05),
  holstered: pose(0.3, -1.15, -0.3, 0.9, 0.2, -0.3),
  inspectA: pose(0.06, -0.3, -0.48, -0.35, -1.25, -0.45),
  inspectB: pose(0.0, -0.32, -0.45, 0.15, 1.35, 0.4),
  grab: pose(0.36, -0.7, -0.3, 0.6, 0.35, -0.5),
};

/** Swing keyframes: [time 0..1, pose, ease into this key]. */
type Ease = (t: number) => number;
const easeInOut: Ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeInQuad: Ease = (t) => t * t * t;
const easeOut: Ease = (t) => 1 - Math.pow(1 - t, 3);
const easeOutBack: Ease = (t) => {
  const c1 = 1.5, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

const SWING: Array<[number, Pose, Ease]> = [
  [0, POSES.rest, easeInOut],
  [0.3, pose(0.36, -0.24, -0.3, 0.95, 0.15, -0.35), easeInOut], // wind-up over the shoulder
  [MINING.STRIKE_AT, pose(0.1, -0.3, -0.58, -1.3, 0.06, 0.18), easeInQuad], // strike
  [0.54, pose(0.13, -0.27, -0.55, -1.1, 0.05, 0.12), easeOut], // recoil
  [1, POSES.rest, easeInOut],
];

type ActionState = "none" | "swing" | "inspect" | "equip" | "holster" | "grab";

/**
 * Procedural animation for the FP rig, layered:
 *   base pose (rest/crouch/sprint blend) → action (swing/inspect/equip)
 *   → locomotion bob → look sway → strafe tilt → jump/land → impact recoil → breathing.
 * Exposes `onStrike` fired at the exact contact frame of a swing.
 */
export class ViewModelAnimator {
  onStrike: (() => void) | null = null;
  holstered = false;

  private action: ActionState = "equip";
  private actionT = 0;
  private struck = false;
  private time = 0;
  private sprintBlend = 0;
  private crouchBlend = 0;
  private swingQueued = false;

  private readonly look = new Spring3(90, 11);
  private readonly lookRot = new Spring3(110, 12);
  private readonly vertical = new Spring(140, 12);
  private readonly recoil = new Spring3(260, 16);
  private readonly tilt = new Spring(80, 12);

  private readonly basePose: Pose = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  private readonly actionPose: Pose = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  private readonly tmpQ = new THREE.Quaternion();
  private readonly tmpE = new THREE.Euler();

  constructor(private readonly vm: ViewModel, private readonly player: PlayerController) {}

  get swinging() {
    return this.action === "swing";
  }

  get busy() {
    return this.action !== "none";
  }

  /** Request a swing; queued if one is in progress (seamless chaining while held). */
  swing() {
    if (this.holstered || this.action === "equip" || this.action === "holster") return;
    if (this.action === "swing") {
      this.swingQueued = true;
      return;
    }
    this.start("swing");
  }

  /** Quick reach-down to pick something up (tool swings aside). */
  grab() {
    if (this.action === "equip" || this.action === "holster") return;
    this.start("grab");
    this.vertical.impulse(-0.6);
  }

  inspect() {
    if (this.holstered || this.action !== "none") return;
    this.start("inspect");
  }

  toggleHolster() {
    if (this.action === "equip" || this.action === "holster") return;
    const next: ActionState = this.holstered ? "equip" : "holster";
    if (next === "equip") this.vm.setVisible(true);
    this.start(next);
  }

  /** Called when a strike connects with something solid. */
  impact(strength = 1) {
    this.recoil.impulse(0, 0.5 * strength, 1.6 * strength);
  }

  onJump() {
    this.vertical.impulse(-0.35);
  }

  onLand(impact: number) {
    this.vertical.impulse(-Math.min(impact, 12) * 0.09);
  }

  addLook(dx: number, dy: number) {
    this.lookRot.impulse(dy * 4, dx * 4, 0);
    this.look.impulse(dx * 0.6, -dy * 0.6, 0);
  }

  private start(a: ActionState) {
    this.action = a;
    this.actionT = 0;
    this.struck = false;
  }

  update(dt: number) {
    dt = Math.max(0, dt);
    const p = this.player;
    this.time += dt;

    // ---- Base pose blend ----
    this.sprintBlend = damp(this.sprintBlend, p.sprinting && p.horizontalSpeed > 5 && this.action === "none" ? 1 : 0, 9, dt);
    this.crouchBlend = damp(this.crouchBlend, p.crouchT, 10, dt);
    this.basePose.p.copy(POSES.rest.p).lerp(POSES.crouch.p, this.crouchBlend);
    this.basePose.q.copy(POSES.rest.q).slerp(POSES.crouch.q, this.crouchBlend);
    this.basePose.p.lerp(POSES.sprint.p, this.sprintBlend);
    this.basePose.q.slerp(POSES.sprint.q, this.sprintBlend);

    // ---- Action layer ----
    let target = this.basePose;
    switch (this.action) {
      case "swing": {
        this.actionT += dt / MINING.SWING_INTERVAL;
        if (!this.struck && this.actionT >= MINING.STRIKE_AT) {
          this.struck = true;
          this.onStrike?.();
        }
        if (this.actionT >= 1) {
          if (this.swingQueued) {
            this.swingQueued = false;
            this.start("swing");
            this.actionT = 0;
          } else {
            this.action = "none";
          }
        }
        this.sampleSwing(clamp(this.actionT, 0, 1), this.actionPose);
        target = this.actionPose;
        break;
      }
      case "inspect": {
        this.actionT += dt / 2.6;
        const t = this.actionT;
        if (t >= 1) this.action = "none";
        // rest → A → B → rest
        if (t < 0.25) this.blend(this.basePose, POSES.inspectA, easeInOut(t / 0.25));
        else if (t < 0.7) this.blend(POSES.inspectA, POSES.inspectB, easeInOut((t - 0.25) / 0.45));
        else this.blend(POSES.inspectB, this.basePose, easeInOut(clamp((t - 0.7) / 0.3, 0, 1)));
        target = this.actionPose;
        break;
      }
      case "grab": {
        this.actionT += dt / 0.5;
        const t = this.actionT;
        if (t >= 1) this.action = "none";
        if (t < 0.4) this.blend(this.basePose, POSES.grab, easeInOut(t / 0.4));
        else this.blend(POSES.grab, this.basePose, easeInOut(clamp((t - 0.4) / 0.6, 0, 1)));
        target = this.actionPose;
        break;
      }
      case "equip": {
        this.actionT += dt / 0.55;
        if (this.actionT >= 1) {
          this.action = "none";
          this.holstered = false;
        }
        this.blend(POSES.holstered, this.basePose, easeOutBack(clamp(this.actionT, 0, 1)));
        target = this.actionPose;
        break;
      }
      case "holster": {
        this.actionT += dt / 0.4;
        if (this.actionT >= 1) {
          this.action = "none";
          this.holstered = true;
          this.vm.setVisible(false);
        }
        this.blend(this.basePose, POSES.holstered, easeInOut(clamp(this.actionT, 0, 1)));
        target = this.actionPose;
        break;
      }
    }

    // ---- Additive layers on the tool ----
    const tool = this.vm.tool;
    tool.position.copy(target.p);
    tool.quaternion.copy(target.q);

    // Locomotion bob: figure-8, stronger and with roll when sprinting.
    const ph = p.stridePhase;
    const mb = Math.min(p.moveBlend, 1.6) * (this.action === "swing" ? 0.35 : 1);
    const sprintK = 1 + this.sprintBlend * 1.4;
    tool.position.x += Math.cos(ph) * 0.012 * mb * sprintK;
    tool.position.y += -Math.abs(Math.sin(ph)) * 0.014 * mb * sprintK;
    this.tmpQ.setFromEuler(this.tmpE.set(Math.sin(ph * 2) * 0.02 * mb * sprintK, 0, Math.cos(ph) * 0.05 * mb * this.sprintBlend));
    tool.quaternion.multiply(this.tmpQ);

    // Breathing (idle), fades out when moving.
    const idle = 1 - clamp(p.moveBlend, 0, 1);
    tool.position.y += Math.sin(this.time * 1.7) * 0.004 * idle;
    tool.position.x += Math.sin(this.time * 0.9) * 0.002 * idle;

    // Impact recoil.
    this.recoil.update(dt);
    tool.position.z += this.recoil.z.value * 0.03;
    tool.position.y += this.recoil.y.value * 0.02;
    this.tmpQ.setFromEuler(this.tmpE.set(this.recoil.z.value * 0.12, 0, 0));
    tool.quaternion.premultiply(this.tmpQ);

    // ---- Whole-rig layers (arms + tool) ----
    this.look.update(dt);
    this.lookRot.update(dt);
    this.vertical.update(dt);
    const right = (p.vel.x * Math.cos(p.yaw) - p.vel.z * Math.sin(p.yaw));
    this.tilt.target = -right * 0.012;
    this.tilt.update(dt);
    const fwdSpeed = -(p.vel.x * Math.sin(p.yaw) + p.vel.z * Math.cos(p.yaw));

    const piv = this.vm.pivot;
    piv.position.set(
      clamp(-this.look.x.value * 0.02, -0.04, 0.04),
      clamp(this.look.y.value * 0.02, -0.04, 0.04) + this.vertical.value * 0.05 + (p.grounded ? 0 : -0.01),
      clamp(fwdSpeed * 0.0035, -0.02, 0.03),
    );
    piv.rotation.set(
      clamp(this.lookRot.x.value * 0.02, -0.08, 0.08) + this.vertical.value * 0.04,
      clamp(this.lookRot.y.value * 0.02, -0.08, 0.08),
      this.tilt.value + clamp(this.lookRot.y.value * 0.01, -0.05, 0.05),
    );

    this.vm.solve();
  }

  private sampleSwing(t: number, out: Pose) {
    for (let i = 1; i < SWING.length; i++) {
      const [t1, p1, ease] = SWING[i]!;
      const [t0, p0] = SWING[i - 1]!;
      if (t <= t1) {
        const k = ease((t - t0) / (t1 - t0));
        const from = i === 1 ? this.basePose : p0;
        const to = i === SWING.length - 1 ? this.basePose : p1;
        out.p.copy(from.p).lerp(to.p, k);
        out.q.copy(from.q).slerp(to.q, k);
        return;
      }
    }
    out.p.copy(this.basePose.p);
    out.q.copy(this.basePose.q);
  }

  private blend(a: Pose, b: Pose, k: number) {
    this.actionPose.p.copy(a.p).lerp(b.p, k);
    this.actionPose.q.copy(a.q).slerp(b.q, k);
  }
}
