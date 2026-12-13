import type * as THREE from "three";
import { MINING } from "../../../shared/data/constants";
import { PlayerFlags } from "../../../shared/net/protocol";
import { clamp, damp } from "../../../shared/util/math";
import { type AvatarJoints, holdTool, RIG, WRIST } from "./avatarJoints";
import { type AvatarPose, blend, CROUCH, HANG, HOVER, JUMP, READ, SEATED, swing } from "./avatarPoses";

/**
 * Drives the avatar joints from replicated state, in layers: the gait from the velocity (arms opposite to the legs,
 * backpedal), crouch, airborne or jetpack hover, then what the player is doing: reading the wrist computer, hanging
 * from the zipline, sitting at a rover's wheel, and the tool's blow on the first-person swing's beat. Every angle
 * keeps to the anatomy (avatarJoints.ts): knees only fold back, elbows only flex forward, the torso leans forward.
 */
export class AvatarAnimator {
  private phase = 0;
  private speed = 0;
  private crouch = 0;
  private air = 0;
  private hover = 0;
  private read = 0;
  private hang = 0;
  private seat = 0;
  private armed = 1;
  /** Where the running swing is (0..1), -1 when none; `late`: how far it trails a blow the server confirmed. */
  private swingT = -1;
  private late = 0;
  private time = Math.random() * 10;
  private readonly pose = {} as AvatarPose;

  /** Their blow just landed (the server said so): bring the swing to its impact, so both happen together. */
  strike() {
    if (this.swingT < 0) this.swingT = MINING.STRIKE_AT * 0.85;
    const d = MINING.STRIKE_AT - this.swingT;
    this.late = d > 0.5 ? d - 1 : d < -0.5 ? d + 1 : d;
  }

  /** @param vel world-space velocity estimated from interpolation */
  update(j: AvatarJoints, dt: number, yaw: number, pitch: number, flags: number, vel: THREE.Vector3) {
    this.time += dt;
    const has = (f: PlayerFlags) => (flags & f) !== 0;
    const seated = has(PlayerFlags.Driving);
    const hanging = has(PlayerFlags.Zipline) && !seated;
    const carried = seated || hanging;
    const grounded = has(PlayerFlags.Grounded) && !carried;
    const crouching = has(PlayerFlags.Crouching) && grounded;
    const sprinting = has(PlayerFlags.Sprinting) && grounded;

    this.speed = damp(this.speed, grounded ? Math.hypot(vel.x, vel.z) : 0, 10, dt);
    this.crouch = damp(this.crouch, crouching ? 1 : 0, 10, dt);
    this.air = damp(this.air, grounded || carried ? 0 : 1, 12, dt);
    this.hover = damp(this.hover, has(PlayerFlags.Thrusting) && !grounded ? 1 : 0, 8, dt);
    this.read = damp(this.read, has(PlayerFlags.Menu) && !hanging ? 1 : 0, 9, dt);
    this.hang = damp(this.hang, hanging ? 1 : 0, 12, dt);
    this.seat = damp(this.seat, seated ? 1 : 0, 14, dt);
    this.armed = damp(this.armed, has(PlayerFlags.Holstered) ? 0 : 1, 10, dt);
    const stride = sprinting ? 2.5 : crouching ? 1.25 : 1.75;
    this.phase += (this.speed / stride) * Math.PI * dt;

    const w = clamp(this.speed / 5, 0, 1.6);
    const s = Math.sin(this.phase);
    const c = Math.cos(this.phase);
    // Movement direction relative to facing: walking backwards swings the limbs the other way round.
    const dir = -(vel.x * Math.sin(yaw) + vel.z * Math.cos(yaw)) < -0.3 ? -1 : 1;
    const run = sprinting ? 1 : 0;
    const step = s * (0.55 * w + this.crouch * 0.1) * dir;
    const reach = s * 0.45 * w * dir;
    const carry = 0.3 * this.armed; // the tool's weight keeps the right elbow bent

    const p = Object.assign(this.pose, {
      hipsY: RIG.HIPS_Y + Math.abs(c) * 0.04 * w,
      lean: -(0.06 * w + 0.12 * run) + Math.sin(this.time * 1.7) * 0.012,
      twist: s * 0.16 * w, // the shoulder follows its arm; the pelvis turns the other way, with its leg
      ...{ hipL: step, hipR: -step, kneeL: -Math.max(0, c) * 0.9 * w, kneeR: -Math.max(0, -c) * 0.9 * w },
      ...{ armL: -reach, armLTurn: 0, armLOut: -0.1, elbowL: 0.18 + (0.35 + 0.4 * run) * w },
      ...{ armR: reach + 0.12 * carry, armRTurn: 0, armROut: 0.1, elbowR: 0.18 + carry + (0.35 + 0.4 * run) * w },
      wrist: WRIST.CARRY,
    } satisfies AvatarPose);
    blend(p, { ...CROUCH, hipL: 1.0 + step, hipR: 1.0 - step }, this.crouch);
    blend(p, JUMP, this.air * (1 - this.hover));
    blend(p, HOVER, this.air * this.hover);
    blend(p, READ, this.read);
    if (this.swingT >= 0 || has(PlayerFlags.Mining)) this.swing(p, dt, has(PlayerFlags.Mining) && !carried);
    blend(p, HANG, this.hang);
    blend(p, SEATED, this.seat);
    this.apply(j, p, pitch, s * w);
    j.tool.visible = this.armed > 0.5 && this.hang < 0.5 && this.seat < 0.5;
    j.screen.visible = this.read > 0.05;
    j.screen.scale.setScalar(Math.max(this.read, 0.001));
  }

  /** Advance the swing loop (one per MINING.SWING_INTERVAL while they keep at it) and lay it over the pose. */
  private swing(p: AvatarPose, dt: number, mining: boolean) {
    if (this.swingT < 0) this.swingT = 0;
    const catchUp = this.late * Math.min(1, dt * 14);
    this.late -= catchUp;
    this.swingT += dt / MINING.SWING_INTERVAL + catchUp;
    if (this.swingT >= 1) this.swingT = mining ? this.swingT - 1 : -1;
    if (this.swingT >= 0) swing(p, Math.max(this.swingT, 0));
  }

  private apply(j: AvatarJoints, p: AvatarPose, pitch: number, sway: number) {
    j.hips.position.y = p.hipsY;
    j.hips.rotation.y = -sway * 0.12 * (1 - this.seat);
    j.spine.rotation.set(p.lean, p.twist, 0);
    // The head keeps the player's look whatever the torso does, and drops to the wrist computer while reading it.
    j.head.rotation.set(clamp(pitch, -1.2, 1.2) - p.lean * 0.8 - 0.4 * this.read, -p.twist * 0.8, 0);
    j.hipL.rotation.x = p.hipL;
    j.hipR.rotation.x = p.hipR;
    j.kneeL.rotation.x = Math.min(0, p.kneeL);
    j.kneeR.rotation.x = Math.min(0, p.kneeR);
    j.shoulderL.rotation.set(p.armL, p.armLTurn, p.armLOut);
    j.shoulderR.rotation.set(p.armR, p.armRTurn, p.armROut);
    j.elbowL.rotation.x = Math.max(0, p.elbowL);
    j.elbowR.rotation.x = Math.max(0, p.elbowR);
    holdTool(j, p.wrist);
  }
}
