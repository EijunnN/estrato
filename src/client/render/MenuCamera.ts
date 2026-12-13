import * as THREE from "three";
import { WORLD } from "../../shared/data/constants";
import type { Ground } from "../world/streaming/Ground";

/** Keep the fixed orbital landmark on the free side of the menu. */
export class MenuCamera {
  private readonly target = new THREE.Vector3();

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    private readonly ground: Ground,
    private readonly axis: THREE.Vector3,
  ) {}

  update(t: number) {
    const az = Math.atan2(this.axis.z, this.axis.x);
    const back = az + Math.PI;
    const px = Math.cos(back) * 30 + Math.sin(t * 0.05) * 18;
    const pz = Math.sin(back) * 30 + Math.cos(t * 0.04) * 18;
    const py = Math.max(this.ground.height(px, pz), WORLD.SEA_LEVEL) + 7 + Math.sin(t * 0.07) * 1.5;
    this.camera.position.set(px, py, pz);
    // On compact menus the nav runs horizontally below the title. On desktop the room card fills the middle.
    const stacked = window.innerWidth <= 900;
    const offset = Math.atan((stacked ? 0.36 : 0.51) * this.camera.aspect);
    const yaw = az - offset + Math.sin(t * 0.03) * 0.023;
    const elevation = Math.atan2(this.axis.y, Math.hypot(this.axis.x, this.axis.z) * Math.cos(az - yaw));
    const lift = py + 100 * Math.tan(elevation - (stacked ? 0.346 : 0.27) + 0.016 * Math.sin(t * 0.05));
    this.target.set(px + Math.cos(yaw) * 100, lift, pz + Math.sin(yaw) * 100);
    this.camera.lookAt(this.target);
    if (this.camera.fov !== 70) {
      this.camera.fov = 70;
      this.camera.updateProjectionMatrix();
    }
  }
}
