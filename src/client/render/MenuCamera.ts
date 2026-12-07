import * as THREE from "three";
import { WORLD } from "../../shared/data/constants";
import type { Ground } from "../world/streaming/Ground";

/** Where the gas giant sits relative to the sun (must match `Sky`). */
const GIANT_AZ_OFFSET = (112 * Math.PI) / 180;

/**
 * Slow cinematic drift over the landscape for the main menu. Frames the gas
 * giant in the free right third of the screen, away from the menu panels.
 */
export class MenuCamera {
  private readonly target = new THREE.Vector3();

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    private readonly ground: Ground,
    private readonly sunDir: THREE.Vector3,
  ) {}

  update(t: number) {
    const giantAz = Math.atan2(this.sunDir.z, this.sunDir.x) + GIANT_AZ_OFFSET;
    const back = giantAz + Math.PI;
    const px = Math.cos(back) * 30 + Math.sin(t * 0.05) * 18;
    const pz = Math.sin(back) * 30 + Math.cos(t * 0.04) * 18;
    const py = Math.max(this.ground.height(px, pz), WORLD.SEA_LEVEL) + 7 + Math.sin(t * 0.07) * 1.5;
    this.camera.position.set(px, py, pz);
    const yaw = giantAz - 0.78 + Math.sin(t * 0.03) * 0.08;
    const lift = py + 30 + Math.sin(t * 0.05) * 4;
    this.target.set(px + Math.cos(yaw) * 100, lift, pz + Math.sin(yaw) * 100);
    this.camera.lookAt(this.target);
    if (this.camera.fov !== 70) {
      this.camera.fov = 70;
      this.camera.updateProjectionMatrix();
    }
  }
}
