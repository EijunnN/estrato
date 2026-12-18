import * as THREE from "three";
import { cableLength, cablePoint, nearestOnCable, rayToCable } from "../../shared/cables/catenary";
import { nextCable, rideDirection, ZIPLINE, type ZipCable, type ZipDir } from "../../shared/cables/zipline";
import type { Input } from "../core/Input";
import type { PlayerController } from "./PlayerController";

interface Ride {
  cable: ZipCable;
  k: number;
  dir: ZipDir;
  length: number;
  profile?: Float64Array;
}

/** Ignore F for this long after hooking on (the same press must not let go at once). */
const SETTLE = 0.3;
const ACCEL = 18;

/**
 * The magnetic zipline (gear `hands`, client physics like the jetpack): near a power cable F hooks the player on and
 * they slide along its real hanging curve toward the end they look at, at SPEED (FAST with SHIFT). At a pole or tower
 * they jump to the next cable that leaves the way they look, without letting go; with none they drop off there.
 * F lets go; SPACE lets go with a hop up, keeping the speed (straight into the jetpack).
 */
export class Zipline {
  /** Worn (the server says so: gear.hands). */
  worn = false;
  /** The cable within reach this frame, for the HUD prompt. */
  near: { cable: ZipCable; k: number } | null = null;
  /** Riding a cable that carries power: livelier sparks and buzz. */
  live = false;
  speed = 0;
  private ride: Ride | null = null;
  private age = 0;
  private readonly q = new THREE.Vector3();
  private readonly t = new THREE.Vector3();

  constructor(
    private readonly cables: () => Iterable<ZipCable>,
    private readonly powered: (c: ZipCable) => boolean,
    private readonly ground: (x: number, z: number, y: number) => number,
  ) {}

  get riding() {
    return this.ride !== null;
  }

  /** Where the hands are on the cable now (sparks fly from here), or null when not riding. */
  hands(out: THREE.Vector3): THREE.Vector3 | null {
    return this.ride
      ? cablePoint(this.ride.cable.pa, this.ride.cable.pb, this.ride.k, out, this.ride.cable.profile)
      : null;
  }

  /** Each frame on foot: a cable the player could hook on to (hands close to it, or the crosshair on it). */
  scan(p: PlayerController, eye: THREE.Vector3, dir: THREE.Vector3) {
    this.near = null;
    if (!this.worn || this.ride) return;
    const hands = { x: p.pos.x, y: p.pos.y + ZIPLINE.HANG, z: p.pos.z };
    let best = Number.POSITIVE_INFINITY;
    const list = [...this.cables()].filter((c) => flatDistance(hands, c) < ZIPLINE.RAY_REACH + 2);
    for (const c of list) {
      const n = nearestOnCable(c.pa, c.pb, hands, c.profile);
      if (n.d <= ZIPLINE.GRAB && n.d < best) [best, this.near] = [n.d, { cable: c, k: n.k }];
    }
    if (this.near) return;
    for (const c of list) {
      const h = rayToCable(eye, dir, c.pa, c.pb, ZIPLINE.RAY_REACH, ZIPLINE.RAY_RADIUS, c.profile);
      if (h && h.t < best) [best, this.near] = [h.t, { cable: c, k: h.k }];
    }
  }

  /** Hook on to the cable in reach, heading the way the player looks. */
  grab(p: PlayerController): boolean {
    if (!this.near) return false;
    const { cable, k } = this.near;
    const dir = rideDirection(cable, look(p));
    this.ride = {
      cable,
      k: Math.min(0.995, Math.max(0.005, k)),
      dir,
      profile: cable.profile,
      length: cableLength(cable.pa, cable.pb, 24, cable.profile),
    };
    this.speed = Math.max(8, p.horizontalSpeed);
    this.age = 0;
    this.near = null;
    return true;
  }

  /** One fixed step: true while it carries the player (the controller's own physics stays off). */
  step(dt: number, p: PlayerController, input: Input): boolean {
    const r = this.ride;
    if (!r) return false;
    if (r.profile !== r.cable.profile) {
      r.profile = r.cable.profile;
      r.length = cableLength(r.cable.pa, r.cable.pb, 24, r.profile);
    }
    this.age += dt;
    if (input.pressedFixed("jump")) return this.letGo(p, true);
    if (this.age > SETTLE && input.pressedFixed("inspect")) return this.letGo(p, false);
    const target = input.down("sprint") ? ZIPLINE.FAST : ZIPLINE.SPEED;
    this.speed += Math.sign(target - this.speed) * Math.min(Math.abs(target - this.speed), ACCEL * dt);
    r.k += (r.dir * this.speed * dt) / Math.max(1, r.length);
    if (r.k < 0 || r.k > 1) {
      const over = (r.k < 0 ? -r.k : r.k - 1) * r.length;
      const node = r.dir === 1 ? r.cable.b : r.cable.a;
      const next = nextCable(node, r.cable.id, look(p), this.cables());
      if (!next) {
        r.k = r.k < 0 ? 0 : 1;
        this.place(p, r);
        return this.letGo(p, false);
      }
      const length = cableLength(next.cable.pa, next.cable.pb, 24, next.cable.profile);
      const k = Math.min(1, over / Math.max(1, length));
      this.ride = {
        cable: next.cable,
        profile: next.cable.profile,
        dir: next.dir,
        length,
        k: next.dir === 1 ? k : 1 - k,
      };
    }
    this.place(p, this.ride ?? r);
    return true;
  }

  /** Drop the cable (when the player is hurt or respawns, for instance). */
  stop() {
    this.ride = null;
    this.live = false;
  }

  /** Hang the player under the cable at `r.k`, moving along it. */
  private place(p: PlayerController, r: Ride) {
    const { pa, pb } = r.cable;
    cablePoint(pa, pb, r.k, this.q, r.cable.profile);
    cablePoint(pa, pb, Math.min(1, Math.max(0, r.k + r.dir * 0.01)), this.t, r.cable.profile);
    const along = this.t.sub(this.q);
    if (along.lengthSq() > 1e-8) p.vel.copy(along.normalize().multiplyScalar(this.speed));
    p.pos.set(this.q.x, Math.max(this.q.y - ZIPLINE.HANG, this.ground(this.q.x, this.q.z, this.q.y)), this.q.z);
    this.live = this.powered(r.cable);
  }

  /** Let go, keeping the ride's speed (and hopping up with SPACE). */
  private letGo(p: PlayerController, hop: boolean): false {
    if (hop) p.vel.y = Math.max(p.vel.y, 0) + ZIPLINE.HOP;
    this.stop();
    return false;
  }
}

/** The way the player looks, on the ground plane. */
const look = (p: PlayerController) => ({ x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) });

/** Horizontal distance from `p` to the straight line under cable `c` (a cheap first filter). */
function flatDistance(p: { x: number; z: number }, c: ZipCable): number {
  const dx = c.pb.x - c.pa.x;
  const dz = c.pb.z - c.pa.z;
  const len2 = dx * dx + dz * dz || 1;
  const k = Math.min(1, Math.max(0, ((p.x - c.pa.x) * dx + (p.z - c.pa.z) * dz) / len2));
  return Math.hypot(c.pa.x + dx * k - p.x, c.pa.z + dz * k - p.z);
}
