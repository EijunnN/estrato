import * as THREE from "three";
import { PLAYER, WORLD } from "../../shared/data/constants";
import { clamp } from "../../shared/util/math";
import type { Input } from "../core/Input";
import type { Colliders, CylinderCollider } from "../world/physics/Colliders";
import type { Ground } from "../world/streaming/Ground";
import { BELT_RIDE, type BeltFloor } from "./beltRide";
import { accelerate, pushOutOfCylinders, standingTop } from "./collision";

export interface MovementEvents {
  onJump(): void;
  onLand(impactSpeed: number): void;
  onStep(foot: 0 | 1, intensity: number): void;
}

/**
 * Kinematic first-person character. Runs at a fixed timestep; the camera
 * interpolates between `prevPos` and `pos` for smooth rendering at any refresh rate.
 */
export class PlayerController {
  readonly pos = new THREE.Vector3();
  readonly prevPos = new THREE.Vector3();
  readonly vel = new THREE.Vector3();
  yaw = 0;
  pitch = 0;
  grounded = false;
  sprinting = false;
  crouching = false;
  /** 0 = standing, 1 = fully crouched (smoothed). */
  crouchT = 0;
  /** Accumulated stride phase in radians; drives bob + footsteps. */
  stridePhase = 0;
  /** 0..1 how much the character is currently "walking" (smoothed speed ratio). */
  moveBlend = 0;
  /** Meters of water above the feet (0 on dry land). */
  waterDepth = 0;
  /** Set by gameplay (e.g. mining) to block sprint. */
  sprintBlocked = false;
  /** While it returns true it moves the player instead of these physics (the zipline carries them along a cable). */
  carry: ((dt: number, p: PlayerController, input: Input) => boolean) | null = null;
  /** Runs each fixed step before integrating (the jetpack pushes here). */
  boost: ((dt: number, p: PlayerController, input: Input) => void) | null = null;
  /** The conveyor band under the feet, if any (beltRide); the belt the player stands on carries them along. */
  belt: ((x: number, y: number, z: number) => BeltFloor | null) | null = null;
  /** How fast the belt they stand on carries them (m/s), while `on`. */
  readonly ride = { on: false, vx: 0, vz: 0 };
  /** How much they weigh here, times normal (gravity fields, lifts and the harness set it each step, in boost). */
  gravity = 1;
  /** Where the player wants to go this step (horizontal, length ≤ 1). */
  readonly wish = new THREE.Vector3();

  private coyote = 0;
  private jumpBuffer = 0;
  private lastFoot: 0 | 1 = 1;
  private readonly near = new Set<CylinderCollider>();
  private readonly n = { x: 0, y: 1, z: 0 };

  constructor(
    private readonly grid: Ground,
    private readonly colliders: Colliders,
    private readonly events: MovementEvents,
  ) {}

  /** Stand at (x, z) facing `yaw`: on the ground, or at `y` when that is higher (a floor built over it). */
  spawn(x: number, z: number, yaw = 0, y = -Infinity) {
    this.pos.set(x, Math.max(this.grid.height(x, z), y), z);
    this.prevPos.copy(this.pos);
    this.vel.set(0, 0, 0);
    this.yaw = yaw;
  }

  look(dx: number, dy: number) {
    this.yaw -= dx;
    this.pitch = clamp(this.pitch - dy, -1.53, 1.53);
  }

  get height() {
    return PLAYER.HEIGHT + (PLAYER.CROUCH_HEIGHT - PLAYER.HEIGHT) * this.crouchT;
  }

  get eyeHeight() {
    return this.height - PLAYER.EYE_OFFSET;
  }

  get horizontalSpeed() {
    return Math.hypot(this.vel.x, this.vel.z);
  }

  fixed(dt: number, input: Input) {
    this.prevPos.copy(this.pos);
    if (this.carry?.(dt, this, input)) {
      this.grounded = this.ride.on = false;
      this.moveBlend = 0;
      return;
    }

    // --- Intent ---
    const fwd = (input.down("forward") ? 1 : 0) - (input.down("back") ? 1 : 0);
    const strafe = (input.down("right") ? 1 : 0) - (input.down("left") ? 1 : 0);
    this.crouching = input.down("crouch");
    this.sprinting = input.down("sprint") && fwd > 0 && !this.crouching && !this.sprintBlocked;
    this.crouchT += ((this.crouching ? 1 : 0) - this.crouchT) * (1 - Math.exp(-14 * dt));

    const sin = Math.sin(this.yaw),
      cos = Math.cos(this.yaw);
    this.wish.set(-sin * fwd + cos * strafe, 0, -cos * fwd - sin * strafe);
    if (this.wish.lengthSq() > 1) this.wish.normalize();
    // Wading slows you down proportionally to water depth.
    this.waterDepth = Math.max(0, WORLD.SEA_LEVEL - this.pos.y);
    const wade = 1 - Math.min(this.waterDepth / 1.2, 1) * 0.45;
    const maxSpeed =
      (this.crouching ? PLAYER.CROUCH_SPEED : this.sprinting ? PLAYER.SPRINT_SPEED : PLAYER.WALK_SPEED) * wade;

    // --- Jump buffering / coyote time ---
    if (input.pressedFixed("jump")) this.jumpBuffer = PLAYER.JUMP_BUFFER;
    else this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    this.coyote = this.grounded ? PLAYER.COYOTE_TIME : Math.max(0, this.coyote - dt);

    // --- Horizontal acceleration ---
    if (this.grounded) {
      const speed = this.horizontalSpeed;
      if (speed > 0) {
        const drop = Math.max(speed, 1.5) * PLAYER.GROUND_FRICTION * dt;
        const k = Math.max(0, speed - drop) / speed;
        this.vel.x *= k;
        this.vel.z *= k;
      }
    }
    accelerate(this.vel, this.wish, maxSpeed, this.grounded ? PLAYER.GROUND_ACCEL : PLAYER.AIR_ACCEL, dt);

    if (this.jumpBuffer > 0 && this.coyote > 0) {
      this.vel.y = PLAYER.JUMP_VELOCITY;
      this.grounded = false;
      this.coyote = 0;
      this.jumpBuffer = 0;
      if (this.ride.on) this.vel.set(this.vel.x + this.ride.vx, this.vel.y, this.vel.z + this.ride.vz); // keep its push
      this.events.onJump();
    }

    this.boost?.(dt, this, input);

    // --- Integrate ---
    this.vel.y -= PLAYER.GRAVITY * this.gravity * dt;
    const x0 = this.pos.x,
      z0 = this.pos.z;
    this.pos.addScaledVector(this.vel, dt);
    if (this.grounded && this.ride.on)
      this.pos.set(this.pos.x + this.ride.vx * dt, this.pos.y, this.pos.z + this.ride.vz * dt);

    this.colliders.query(this.pos.x, this.pos.z, PLAYER.RADIUS + 4, this.near);
    pushOutOfCylinders(this.near, this.pos, this.vel, this.height);

    // --- Ground ---
    const wasGrounded = this.grounded;
    const fallSpeed = -this.vel.y;
    const terrain = this.grid.height(this.pos.x, this.pos.z);
    const solid = standingTop(this.near, this.pos); // machines, foundations, ramps
    const belt = this.belt?.(this.pos.x, this.pos.y, this.pos.z) ?? null;
    const floor = Math.max(solid, belt?.top ?? -Infinity);
    const ground = Math.max(terrain, floor);
    const snap = wasGrounded && this.vel.y <= 0 ? 0.45 : 0.02; // stick to slopes when walking downhill
    if (this.pos.y <= ground + snap && this.vel.y <= 0.01) {
      this.pos.y = ground;
      if (floor >= terrain) Object.assign(this.n, { x: 0, y: 1, z: 0 });
      else this.grid.normal(this.pos.x, this.pos.z, this.n);
      if (this.n.y < 0.62) {
        // Too steep: slide down.
        this.grounded = false;
        this.vel.x += this.n.x * PLAYER.GRAVITY * dt * 1.5;
        this.vel.z += this.n.z * PLAYER.GRAVITY * dt * 1.5;
        this.vel.y = Math.min(this.vel.y, 0);
      } else {
        this.grounded = true;
        this.vel.y = 0;
      }
    } else {
      this.grounded = false;
    }
    // Carried while the belt is the floor, or a step under it (over a belt stand: the belt takes you on past it).
    this.ride.on = this.grounded && !!belt && belt.top >= Math.max(terrain, solid) - BELT_RIDE.STEP;
    if (belt && this.ride.on) [this.ride.vx, this.ride.vz] = [belt.vx, belt.vz];
    if (!wasGrounded && this.grounded) this.events.onLand(fallSpeed);

    // --- Stride / footsteps ---
    const hs = Math.min(this.horizontalSpeed, Math.hypot(this.pos.x - x0, this.pos.z - z0) / dt);
    const target = this.grounded ? clamp(hs / PLAYER.WALK_SPEED, 0, 1.6) : 0;
    this.moveBlend += (target - this.moveBlend) * (1 - Math.exp(-10 * dt));
    if (this.grounded && hs > 0.3) {
      const strideLen = this.sprinting ? 2.5 : this.crouching ? 1.25 : 1.75;
      this.stridePhase += (hs / strideLen) * Math.PI * dt;
      const foot = (Math.floor(this.stridePhase / Math.PI) % 2) as 0 | 1;
      if (foot !== this.lastFoot) {
        this.lastFoot = foot;
        this.events.onStep(foot, clamp(hs / PLAYER.SPRINT_SPEED, 0.2, 1));
      }
    }
  }
}
