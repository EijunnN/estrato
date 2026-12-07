import * as THREE from "three";
import { clamp } from "../../../../shared/util/math";
import { Spring, Spring3 } from "../../../core/Spring";
import type { PlayerController } from "../../PlayerController";

/**
 * Additive, spring-driven motion layers:
 *  - on the tool: locomotion bob (figure-8), idle breathing, impact recoil
 *  - on the whole rig pivot: look lag, strafe tilt, jump/land, forward lean
 */
export class RigSway {
  private readonly look = new Spring3(90, 11);
  private readonly lookRot = new Spring3(110, 12);
  private readonly vertical = new Spring(140, 12);
  private readonly recoil = new Spring3(260, 16);
  private readonly tilt = new Spring(80, 12);
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private time = 0;

  addLook(dx: number, dy: number) {
    this.lookRot.impulse(dy * 4, dx * 4, 0);
    this.look.impulse(dx * 0.6, -dy * 0.6, 0);
  }

  dip(v: number) {
    this.vertical.impulse(v);
  }

  impact(strength: number) {
    this.recoil.impulse(0, 0.5 * strength, 1.6 * strength);
  }

  /** Bob + breathing + recoil on top of the tool's posed transform. */
  applyTool(tool: THREE.Object3D, p: PlayerController, sprintBlend: number, swinging: boolean, dt: number) {
    this.time += dt;
    const ph = p.stridePhase;
    const mb = Math.min(p.moveBlend, 1.6) * (swinging ? 0.35 : 1);
    const k = 1 + sprintBlend * 1.4;
    tool.position.x += Math.cos(ph) * 0.012 * mb * k;
    tool.position.y += -Math.abs(Math.sin(ph)) * 0.014 * mb * k;
    this.e.set(Math.sin(ph * 2) * 0.02 * mb * k, 0, Math.cos(ph) * 0.05 * mb * sprintBlend);
    tool.quaternion.multiply(this.q.setFromEuler(this.e));

    const idle = 1 - clamp(p.moveBlend, 0, 1);
    tool.position.y += Math.sin(this.time * 1.7) * 0.004 * idle;
    tool.position.x += Math.sin(this.time * 0.9) * 0.002 * idle;

    this.recoil.update(dt);
    tool.position.z += this.recoil.z.value * 0.03;
    tool.position.y += this.recoil.y.value * 0.02;
    tool.quaternion.premultiply(this.q.setFromEuler(this.e.set(this.recoil.z.value * 0.12, 0, 0)));
  }

  /** Look lag, strafe tilt and vertical springs on the arms+tool pivot. */
  applyPivot(pivot: THREE.Object3D, p: PlayerController, dt: number) {
    this.look.update(dt);
    this.lookRot.update(dt);
    this.vertical.update(dt);
    const right = p.vel.x * Math.cos(p.yaw) - p.vel.z * Math.sin(p.yaw);
    this.tilt.target = -right * 0.012;
    this.tilt.update(dt);
    const fwdSpeed = -(p.vel.x * Math.sin(p.yaw) + p.vel.z * Math.cos(p.yaw));
    const lx = this.look.x.value,
      ly = this.look.y.value;
    const rx = this.lookRot.x.value,
      ry = this.lookRot.y.value;
    const v = this.vertical.value;
    pivot.position.set(
      clamp(-lx * 0.02, -0.04, 0.04),
      clamp(ly * 0.02, -0.04, 0.04) + v * 0.05 + (p.grounded ? 0 : -0.01),
      clamp(fwdSpeed * 0.0035, -0.02, 0.03),
    );
    pivot.rotation.set(
      clamp(rx * 0.02, -0.08, 0.08) + v * 0.04,
      clamp(ry * 0.02, -0.08, 0.08),
      this.tilt.value + clamp(ry * 0.01, -0.05, 0.05),
    );
  }
}
