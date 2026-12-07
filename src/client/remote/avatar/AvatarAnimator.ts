import type * as THREE from "three";
import { MINING } from "../../../shared/data/constants";
import { PlayerFlags } from "../../../shared/net/protocol";
import { clamp, damp } from "../../../shared/util/math";
import type { AvatarJoints } from "./avatarRig";

const smooth = (t: number) => t * t * (3 - 2 * t);

/**
 * Drives the avatar joints from replicated state: velocity-driven gait (with
 * backpedal), crouch, airborne pose, head look, and a mining swing loop synced
 * to the first-person timing.
 */
export class AvatarAnimator {
  private phase = 0;
  private speed = 0;
  private crouch = 0;
  private air = 0;
  private miningT = -1;
  private time = Math.random() * 10;

  /** @param vel world-space velocity estimated from interpolation */
  update(j: AvatarJoints, dt: number, yaw: number, pitch: number, flags: number, vel: THREE.Vector3) {
    this.time += dt;

    const grounded = (flags & PlayerFlags.Grounded) !== 0;
    const crouching = (flags & PlayerFlags.Crouching) !== 0;
    const sprinting = (flags & PlayerFlags.Sprinting) !== 0;
    const mining = (flags & PlayerFlags.Mining) !== 0;

    const hs = Math.hypot(vel.x, vel.z);
    this.speed = damp(this.speed, grounded ? hs : 0, 10, dt);
    this.crouch = damp(this.crouch, crouching ? 1 : 0, 10, dt);
    this.air = damp(this.air, grounded ? 0 : 1, 12, dt);
    const stride = sprinting ? 2.5 : crouching ? 1.25 : 1.75;
    this.phase += (this.speed / stride) * Math.PI * dt;

    const w = clamp(this.speed / 5, 0, 1.6);
    const s = Math.sin(this.phase);
    const c = Math.cos(this.phase);
    const legAmp = 0.55 * w + this.crouch * 0.1;

    // Movement direction relative to facing (for backpedal).
    const fwd = -(vel.x * Math.sin(yaw) + vel.z * Math.cos(yaw));
    const dirSign = fwd < -0.3 ? -1 : 1;

    // Legs.
    j.hipL.rotation.x = -s * legAmp * dirSign - this.crouch * 0.9 - this.air * 0.6;
    j.hipR.rotation.x = s * legAmp * dirSign - this.crouch * 0.9 - this.air * 0.3;
    j.kneeL.rotation.x = Math.max(0, c) * 0.9 * w + this.crouch * 1.5 + this.air * 1.0;
    j.kneeR.rotation.x = Math.max(0, -c) * 0.9 * w + this.crouch * 1.5 + this.air * 0.6;

    // Hips/torso.
    j.hips.position.y = 0.98 - this.crouch * 0.38 + Math.abs(c) * 0.04 * w - this.air * 0.05;
    j.hips.rotation.y = s * 0.12 * w;
    const breathe = Math.sin(this.time * 1.7) * 0.015;
    j.spine.rotation.set(0.08 * w + (sprinting ? 0.15 : 0) + this.crouch * 0.25 + breathe, -s * 0.18 * w, 0);
    j.head.rotation.set(clamp(pitch, -1.2, 1.2) - j.spine.rotation.x * 0.8, s * 0.1 * w, 0);

    // Arms (counter-swing).
    const armAmp = 0.45 * w;
    j.shoulderL.rotation.set(s * armAmp * dirSign + this.air * -0.8, 0, -0.12 - this.air * 0.4);
    j.elbowL.rotation.x = -0.25 - 0.35 * w;
    let rx = -s * armAmp * dirSign - 0.25;
    let ex = -0.55;
    // Mining swing loop (same timing as first person).
    if (mining || this.miningT >= 0) {
      if (this.miningT < 0) this.miningT = 0;
      this.miningT += dt / MINING.SWING_INTERVAL;
      if (this.miningT >= 1) this.miningT = mining ? 0 : -1;
      const t = Math.max(this.miningT, 0);
      const raise =
        t < 0.3
          ? smooth(t / 0.3)
          : t < 0.42
            ? 1 - ((t - 0.3) / 0.12) ** 2 * 1.6
            : -0.6 + smooth((t - 0.42) / 0.58) * 0.6;
      rx = -1.4 - raise * 1.4;
      ex = -0.4 - Math.max(raise, 0) * 0.9;
      j.shoulderL.rotation.x = rx * 0.8;
      j.elbowL.rotation.x = ex;
      j.spine.rotation.x += -raise * 0.15 + 0.12;
    }
    j.shoulderR.rotation.set(rx, 0, 0.12 + this.air * 0.4);
    j.elbowR.rotation.x = ex;
  }
}
