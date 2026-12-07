import * as THREE from "three";
import { MINING } from "../../../../shared/data/constants";
import { clamp } from "../../../../shared/util/math";
import { easeInOut, easeOutBack, POSES, type Pose, SWING } from "./poses";

export type ActionState = "none" | "swing" | "inspect" | "equip" | "holster" | "grab";

/**
 * Action layer of the first-person tool: a small state machine that, given the
 * current base pose, returns the pose for the running action (or the base pose).
 */
export class ToolActions {
  /** Fired on the exact contact frame of each swing. */
  onStrike: (() => void) | null = null;
  /** Fired when the tool should be shown/hidden (equip/holster). */
  onVisible: ((visible: boolean) => void) | null = null;
  holstered = false;
  state: ActionState = "equip";

  private t = 0;
  private struck = false;
  private queued = false;
  private readonly out: Pose = { p: new THREE.Vector3(), q: new THREE.Quaternion() };

  /** Request a swing; queued if one is in progress (seamless chaining while held). */
  swing() {
    if (this.holstered || this.state === "equip" || this.state === "holster") return;
    if (this.state === "swing") this.queued = true;
    else this.start("swing");
  }

  grab(): boolean {
    if (this.state === "equip" || this.state === "holster") return false;
    this.start("grab");
    return true;
  }

  inspect() {
    if (!this.holstered && this.state === "none") this.start("inspect");
  }

  toggleHolster() {
    if (this.state === "equip" || this.state === "holster") return;
    const next: ActionState = this.holstered ? "equip" : "holster";
    if (next === "equip") this.onVisible?.(true);
    this.start(next);
  }

  update(dt: number, base: Pose): Pose {
    switch (this.state) {
      case "swing":
        return this.updateSwing(dt, base);
      case "inspect": {
        const t = this.advance(dt, 2.6);
        if (t < 0.25) return this.blend(base, POSES.inspectA, easeInOut(t / 0.25));
        if (t < 0.7) return this.blend(POSES.inspectA, POSES.inspectB, easeInOut((t - 0.25) / 0.45));
        return this.blend(POSES.inspectB, base, easeInOut(clamp((t - 0.7) / 0.3, 0, 1)));
      }
      case "grab": {
        const t = this.advance(dt, 0.5);
        if (t < 0.4) return this.blend(base, POSES.grab, easeInOut(t / 0.4));
        return this.blend(POSES.grab, base, easeInOut(clamp((t - 0.4) / 0.6, 0, 1)));
      }
      case "equip": {
        const t = this.advance(dt, 0.55);
        if (t >= 1) this.holstered = false;
        return this.blend(POSES.holstered, base, easeOutBack(clamp(t, 0, 1)));
      }
      case "holster": {
        const t = this.advance(dt, 0.4);
        if (t >= 1) {
          this.holstered = true;
          this.onVisible?.(false);
        }
        return this.blend(base, POSES.holstered, easeInOut(clamp(t, 0, 1)));
      }
      default:
        return base;
    }
  }

  private start(a: ActionState) {
    this.state = a;
    this.t = 0;
    this.struck = false;
  }

  /** Advance normalized time over `duration`; ends the action at 1. */
  private advance(dt: number, duration: number): number {
    this.t += dt / duration;
    if (this.t >= 1) this.state = "none";
    return this.t;
  }

  private updateSwing(dt: number, base: Pose): Pose {
    this.t += dt / MINING.SWING_INTERVAL;
    if (!this.struck && this.t >= MINING.STRIKE_AT) {
      this.struck = true;
      this.onStrike?.();
    }
    if (this.t >= 1) {
      if (this.queued) {
        this.queued = false;
        this.start("swing");
      } else this.state = "none";
    }
    return this.sampleSwing(clamp(this.t, 0, 1), base);
  }

  private sampleSwing(t: number, base: Pose): Pose {
    for (let i = 1; i < SWING.length; i++) {
      const [t1, p1, ease] = SWING[i]!;
      const [t0, p0] = SWING[i - 1]!;
      if (t > t1) continue;
      const from = i === 1 ? base : p0;
      const to = i === SWING.length - 1 ? base : p1;
      return this.blend(from, to, ease((t - t0) / (t1 - t0)));
    }
    return base;
  }

  private blend(a: Pose, b: Pose, k: number): Pose {
    this.out.p.copy(a.p).lerp(b.p, k);
    this.out.q.copy(a.q).slerp(b.q, k);
    return this.out;
  }
}
