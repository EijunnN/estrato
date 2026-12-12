import * as THREE from "three";
import { damp } from "../../shared/util/math";
import { Spring } from "../core/Spring";
import type { PlayerController } from "./PlayerController";

/**
 * First-person camera: interpolated eye position + layered procedural motion
 * (head bob, landing dip, strafe roll, sprint FOV, trauma-based shake).
 * All effects are small and spring-damped to stay comfortable.
 */
export class CameraRig {
  baseFov = 78;
  private fov = this.baseFov;
  private roll = 0;
  private readonly landDip = new Spring(170, 15);
  private readonly pitchKick = new Spring(220, 18);
  private trauma = 0;
  private shake = 0;
  addShake(amount: number) {
    this.shake = Math.min(1, this.shake + Math.max(0, amount));
  }
  private time = 0;
  private readonly eye = new THREE.Vector3();
  private readonly euler = new THREE.Euler(0, 0, 0, "YXZ");

  constructor(
    readonly camera: THREE.PerspectiveCamera,
    private readonly player: PlayerController,
  ) {}

  onLand(impact: number) {
    this.landDip.impulse(-Math.min(impact, 14) * 0.22);
    this.addTrauma(Math.min(0.35, Math.max(0, impact - 7) * 0.05));
  }

  onJump() {
    this.pitchKick.impulse(0.25);
  }

  /** Mining impacts etc. 0..1, decays quickly; shake = trauma². */
  addTrauma(t: number) {
    this.trauma = Math.min(1, this.trauma + t);
  }

  kick(pitch: number) {
    this.pitchKick.impulse(pitch);
  }

  get eyePosition() {
    return this.eye;
  }

  update(dt: number, alpha: number) {
    const p = this.player;
    this.time += dt;
    this.landDip.update(dt);
    this.pitchKick.update(dt);

    // Interpolated feet → eye.
    this.eye.lerpVectors(p.prevPos, p.pos, alpha);
    this.eye.y += p.eyeHeight;

    // Head bob: vertical at 2× stride, subtle lateral at 1× stride.
    const mb = Math.min(p.moveBlend, 1.6);
    const bobAmp = p.sprinting ? 0.055 : p.crouching ? 0.02 : 0.035;
    const bobY = Math.abs(Math.sin(p.stridePhase)) * bobAmp * mb - bobAmp * mb * 0.5;
    const bobX = Math.cos(p.stridePhase) * bobAmp * 0.5 * mb;
    const right = new THREE.Vector3(Math.cos(p.yaw), 0, -Math.sin(p.yaw));
    this.eye.addScaledVector(right, bobX);
    this.eye.y += bobY + this.landDip.value * 0.25;

    // Strafe roll.
    const localX = p.vel.x * right.x + p.vel.z * right.z;
    this.roll = damp(this.roll, -localX * 0.0045, 8, dt);

    // Shake (smooth noise via sum of sines, scaled by trauma²).
    this.trauma = Math.max(0, this.trauma - dt * 1.8);
    this.shake *= Math.exp(-1.45 * dt);
    const sh = this.trauma * this.trauma + this.shake;
    const t = this.time * 22;
    const shakeP = (Math.sin(t * 1.3) + Math.sin(t * 2.7 + 1.1) * 0.5) * 0.012 * sh;
    const shakeY = (Math.sin(t * 1.7 + 2.0) + Math.sin(t * 3.1) * 0.5) * 0.012 * sh;
    const shakeR = Math.sin(t * 2.3 + 0.7) * 0.02 * sh;

    this.camera.position.copy(this.eye);
    this.euler.set(
      p.pitch + this.pitchKick.value * 0.05 + this.landDip.value * 0.03 + shakeP,
      p.yaw + shakeY,
      this.roll + shakeR,
    );
    this.camera.quaternion.setFromEuler(this.euler);

    // Sprint FOV.
    const targetFov = this.baseFov + (p.sprinting && p.horizontalSpeed > 6 ? 8 : 0);
    this.fov = damp(this.fov, targetFov, 6, dt);
    if (Math.abs(this.camera.fov - this.fov) > 0.01) {
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    }
  }
}
