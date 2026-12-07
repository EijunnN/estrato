import * as THREE from "three";
import { PLAYER, WORLD } from "../../shared/constants";
import { clamp } from "../../shared/math";
import type { Input } from "../core/Input";
import type { Colliders, CylinderCollider } from "../world/Colliders";
import type { Ground } from "../world/Ground";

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

  private coyote = 0;
  private jumpBuffer = 0;
  private lastFoot: 0 | 1 = 1;
  private readonly near = new Set<CylinderCollider>();
  private readonly wish = new THREE.Vector3();
  private readonly n = { x: 0, y: 1, z: 0 };

  constructor(
    private readonly grid: Ground,
    private readonly colliders: Colliders,
    private readonly events: MovementEvents,
  ) {}

  spawn(x: number, z: number, yaw = 0) {
    this.pos.set(x, this.grid.height(x, z), z);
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

    // --- Intent ---
    const fwd = (input.down("forward") ? 1 : 0) - (input.down("back") ? 1 : 0);
    const strafe = (input.down("right") ? 1 : 0) - (input.down("left") ? 1 : 0);
    this.crouching = input.down("crouch");
    this.sprinting = input.down("sprint") && fwd > 0 && !this.crouching && !this.sprintBlocked;
    this.crouchT += ((this.crouching ? 1 : 0) - this.crouchT) * (1 - Math.exp(-14 * dt));

    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    this.wish.set(-sin * fwd + cos * strafe, 0, -cos * fwd - sin * strafe);
    if (this.wish.lengthSq() > 1) this.wish.normalize();
    // Wading slows you down proportionally to water depth.
    this.waterDepth = Math.max(0, WORLD.SEA_LEVEL - this.pos.y);
    const wade = 1 - Math.min(this.waterDepth / 1.2, 1) * 0.45;
    const maxSpeed = (this.crouching ? PLAYER.CROUCH_SPEED : this.sprinting ? PLAYER.SPRINT_SPEED : PLAYER.WALK_SPEED) * wade;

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
      this.accelerate(maxSpeed, PLAYER.GROUND_ACCEL, dt);
    } else {
      this.accelerate(maxSpeed, PLAYER.AIR_ACCEL, dt);
    }

    if (this.jumpBuffer > 0 && this.coyote > 0) {
      this.vel.y = PLAYER.JUMP_VELOCITY;
      this.grounded = false;
      this.coyote = 0;
      this.jumpBuffer = 0;
      this.events.onJump();
    }

    // --- Integrate ---
    this.vel.y -= PLAYER.GRAVITY * dt;
    this.pos.addScaledVector(this.vel, dt);

    this.resolveColliders();


    // --- Ground ---
    const wasGrounded = this.grounded;
    const fallSpeed = -this.vel.y;
    let ground = this.grid.height(this.pos.x, this.pos.z);
    ground = Math.max(ground, this.standOnColliders());
    const snap = wasGrounded && this.vel.y <= 0 ? 0.45 : 0.02; // stick to slopes when walking downhill
    if (this.pos.y <= ground + snap && this.vel.y <= 0.01) {
      this.pos.y = ground;
      this.grid.normal(this.pos.x, this.pos.z, this.n);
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
    if (!wasGrounded && this.grounded) this.events.onLand(fallSpeed);

    // --- Stride / footsteps ---
    const hs = this.horizontalSpeed;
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

  private accelerate(maxSpeed: number, accel: number, dt: number) {
    if (this.wish.lengthSq() === 0) return;
    const wishSpeed = maxSpeed * this.wish.length();
    const dir = this.wish.clone().normalize();
    const current = this.vel.x * dir.x + this.vel.z * dir.z;
    const add = wishSpeed - current;
    if (add <= 0) return;
    const a = Math.min(accel * wishSpeed * dt * 0.2, add);
    this.vel.x += dir.x * a;
    this.vel.z += dir.z * a;
  }

  /** Push the player out of cylinders; small ones can be stepped onto. */
  private resolveColliders() {
    const r = PLAYER.RADIUS;
    this.colliders.query(this.pos.x, this.pos.z, r + 4, this.near);
    for (const c of this.near) {
      if (this.pos.y >= c.top - 0.05 || this.pos.y + this.height <= c.bottom) continue;
      const dx = this.pos.x - c.x;
      const dz = this.pos.z - c.z;
      const d = Math.hypot(dx, dz);
      const minD = c.radius + r;
      if (d >= minD) continue;
      if (c.top - this.pos.y < 0.45 && this.vel.y <= 0.1) continue; // step-up handled by standOnColliders
      const nx = d > 1e-4 ? dx / d : 1;
      const nz = d > 1e-4 ? dz / d : 0;
      this.pos.x = c.x + nx * minD;
      this.pos.z = c.z + nz * minD;
      const vn = this.vel.x * nx + this.vel.z * nz;
      if (vn < 0) {
        this.vel.x -= vn * nx;
        this.vel.z -= vn * nz;
      }
    }
  }

  private standOnColliders(): number {
    let top = -Infinity;
    for (const c of this.near) {
      const d = Math.hypot(this.pos.x - c.x, this.pos.z - c.z);
      if (d < c.radius * 0.9 && this.pos.y >= c.top - 0.45) top = Math.max(top, c.top);
    }
    return top;
  }
}
