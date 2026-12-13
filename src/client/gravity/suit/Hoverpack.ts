import { PLAYER } from "../../../shared/data/constants";
import type { Input } from "../../core/Input";
import type { PlayerController } from "../../player/PlayerController";

/** The gravity harness: climb and sink (m/s), cruising speed, seconds of reserve off the grid, how far a powered
 * machine may be to feed it (m), how high over the ground it holds (m), and how fast it sets down on reserve. */
export const HOVERPACK = { RISE: 5, SINK: 5, SPEED: 9, RESERVE: 8, LINK: 45, CEILING: 70, LAND: 2.6 } as const;
/** Airborne this long before SPACE engages it (a plain jump stays a jump). */
const ARM_DELAY = 0.15;
const toward = (v: number, target: number, step: number) => v + Math.min(step, Math.max(-step, target - v));

/**
 * The gravity harness on the suit's back (client physics, like the J-4): in the air SPACE engages it and the player
 * hangs where they are: SPACE climbs, C sinks, letting go holds the position, so they can build from the air. It runs
 * off any powered machine within LINK metres; away from one only the reserve is left, and when that runs out it sets
 * the player down gently instead of dropping them.
 */
export class Hoverpack {
  /** Worn (the server says so: gear.back). */
  worn = false;
  /** Holding the player up now. */
  on = false;
  /** 0..1: what is left away from a power network. */
  reserve = 1;
  /** Fed by a network now. */
  linked = false;
  private air = 0;

  /** One fixed step; true while it flies the player (the jetpack and gravity stay out of it). */
  step(dt: number, p: PlayerController, input: Input, linked: boolean, floor: number): boolean {
    this.linked = linked && this.worn;
    if (p.grounded || !this.worn) {
      this.air = 0;
      this.on = false;
      this.reserve = Math.min(1, this.reserve + dt / 3);
      return false;
    }
    this.air += dt;
    if (!this.on && this.air > ARM_DELAY && input.pressedFixed("jump")) this.on = true;
    if (!this.on) return false;
    this.reserve = this.linked
      ? Math.min(1, this.reserve + dt / 3)
      : Math.max(0, this.reserve - dt / HOVERPACK.RESERVE);
    const spent = this.reserve <= 0;
    const high = p.pos.y - floor > HOVERPACK.CEILING;
    const up = input.down("jump") && !spent && !high;
    const target = spent ? -HOVERPACK.LAND : up ? HOVERPACK.RISE : input.down("crouch") ? -HOVERPACK.SINK : 0;
    p.gravity = 0;
    p.vel.y = toward(p.vel.y, target, 26 * dt);
    // Level flight: toward where the player wants to go, and to a stop when they let go (holding position).
    const accel = PLAYER.AIR_ACCEL * 2.2 * dt;
    p.vel.x = toward(p.vel.x, p.wish.x * HOVERPACK.SPEED, accel);
    p.vel.z = toward(p.vel.z, p.wish.z * HOVERPACK.SPEED, accel);
    return true;
  }
}
