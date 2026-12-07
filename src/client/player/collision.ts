import type * as THREE from "three";
import { PLAYER } from "../../shared/data/constants";
import type { CylinderCollider } from "../world/physics/Colliders";

/** Highest collider top that can be stood on (or stepped onto) at the feet position. */
export function standingTop(near: Iterable<CylinderCollider>, pos: THREE.Vector3): number {
  let top = -Infinity;
  for (const c of near) {
    const d = Math.hypot(pos.x - c.x, pos.z - c.z);
    if (d < c.radius * 0.9 && pos.y >= c.top - 0.45) top = Math.max(top, c.top);
  }
  return top;
}

/**
 * Push a vertical capsule (feet at `pos`, given height) out of cylinders and
 * remove the velocity component into them. Low obstacles are left for step-up.
 */
export function pushOutOfCylinders(
  near: Iterable<CylinderCollider>,
  pos: THREE.Vector3,
  vel: THREE.Vector3,
  height: number,
) {
  const r = PLAYER.RADIUS;
  for (const c of near) {
    if (pos.y >= c.top - 0.05 || pos.y + height <= c.bottom) continue;
    const dx = pos.x - c.x;
    const dz = pos.z - c.z;
    const d = Math.hypot(dx, dz);
    const minD = c.radius + r;
    if (d >= minD) continue;
    if (c.top - pos.y < 0.45 && vel.y <= 0.1) continue; // step-up handled by standingTop
    const nx = d > 1e-4 ? dx / d : 1;
    const nz = d > 1e-4 ? dz / d : 0;
    pos.x = c.x + nx * minD;
    pos.z = c.z + nz * minD;
    const vn = vel.x * nx + vel.z * nz;
    if (vn < 0) {
      vel.x -= vn * nx;
      vel.z -= vn * nz;
    }
  }
}
