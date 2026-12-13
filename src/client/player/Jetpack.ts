import { JETPACK, PLAYER } from "../../shared/data/constants";
import type { Input } from "../core/Input";
import { Hoverpack } from "../gravity/suit/Hoverpack";
import type { PlayerController } from "./PlayerController";

/** Airborne this long before holding SPACE fires it (a plain jump stays a jump). */
const ARM_DELAY = 0.15;

/**
 * The J-4 on the suit's back (client physics; the server only checks it is worn): in the air, holding SPACE pushes
 * up to MAX_RISE m/s (three floors on a full charge), or brakes a fall with short taps, and gives extra air control. A full charge lasts BURN_SECONDS
 * of thrust and refills in REFILL_SECONDS standing on the ground.
 */
export class Jetpack {
  /** Worn (the server says so: gear.back). */
  worn = false;
  /** 0..1. */
  charge = 1;
  /** Firing this step (sent to teammates as PlayerFlags.Thrusting). */
  thrusting = false;
  /** The gravity harness, the other thing the back slot takes (client/gravity). */
  readonly hover = new Hoverpack();
  private air = 0;

  constructor(back: string | null = null) {
    this.wear(back);
  }

  /** What the server says is on the suit's back. */
  wear(item: string | null) {
    this.worn = item === "jetpack";
    this.hover.worn = item === "hoverpack";
  }

  /** One fixed step, after the jump and before the controller integrates. */
  step(dt: number, p: PlayerController, input: Input) {
    if (p.grounded) {
      this.air = 0;
      this.thrusting = false;
      this.charge = Math.min(1, this.charge + dt / JETPACK.REFILL_SECONDS);
      return;
    }
    this.air += dt;
    this.thrusting = this.worn && this.charge > 0 && this.air > ARM_DELAY && input.down("jump");
    if (!this.thrusting) return;
    this.charge = Math.max(0, this.charge - dt / JETPACK.BURN_SECONDS);
    p.vel.y = Math.min(JETPACK.MAX_RISE, p.vel.y + JETPACK.THRUST * dt);
    // Steering: push along where the player wants to go, up to a little over walking speed.
    if (p.wish.lengthSq() === 0) return;
    const top = PLAYER.WALK_SPEED * 1.5;
    const along = p.vel.x * p.wish.x + p.vel.z * p.wish.z;
    const add = Math.min(PLAYER.AIR_ACCEL * JETPACK.AIR_CONTROL * dt, Math.max(0, top - along));
    p.vel.x += p.wish.x * add;
    p.vel.z += p.wish.z * add;
  }
}
