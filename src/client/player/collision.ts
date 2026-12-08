import type * as THREE from "three";
import { PLAYER } from "../../shared/data/constants";
import type { CylinderCollider } from "../world/physics/Colliders";

/** Where a circle must move to clear a collider, and the way it was pushed. */
const out = { x: 0, z: 0, nx: 0, nz: 0 };

/** Whether (x, z) is over the collider, shrunk to `share` of its size. */
function over(c: CylinderCollider, x: number, z: number, share: number) {
  const dx = x - c.x;
  const dz = z - c.z;
  const b = c.box;
  if (!b) return Math.hypot(dx, dz) < c.radius * share;
  return Math.abs(dx * b.cos - dz * b.sin) < b.hx * share && Math.abs(dx * b.sin + dz * b.cos) < b.hz * share;
}

/** Fill `out` if a circle (x, z, r) overlaps the collider; false when it is clear. */
export function overlap(c: CylinderCollider, x: number, z: number, r: number): typeof out | null {
  const dx = x - c.x;
  const dz = z - c.z;
  const b = c.box;
  if (!b) {
    const d = Math.hypot(dx, dz);
    const minD = c.radius + r;
    if (d >= minD) return null;
    out.nx = d > 1e-4 ? dx / d : 1;
    out.nz = d > 1e-4 ? dz / d : 0;
    out.x = c.x + out.nx * minD;
    out.z = c.z + out.nz * minD;
    return out;
  }
  // In the box's own axes: nearest point of the box, then out from it (rounded corners).
  const lx = dx * b.cos - dz * b.sin;
  const lz = dx * b.sin + dz * b.cos;
  const qx = Math.max(-b.hx, Math.min(b.hx, lx));
  const qz = Math.max(-b.hz, Math.min(b.hz, lz));
  const d = Math.hypot(lx - qx, lz - qz);
  if (d >= r) return null;
  let [ex, ez, px, pz] = [0, 0, lx, lz];
  if (d > 1e-4) {
    [ex, ez] = [(lx - qx) / d, (lz - qz) / d];
    [px, pz] = [qx + ex * r, qz + ez * r];
  } else if (b.hx - Math.abs(lx) < b.hz - Math.abs(lz)) {
    ex = Math.sign(lx) || 1; // inside: out through the nearest side
    px = ex * (b.hx + r);
  } else {
    ez = Math.sign(lz) || 1;
    pz = ez * (b.hz + r);
  }
  out.nx = ex * b.cos + ez * b.sin;
  out.nz = -ex * b.sin + ez * b.cos;
  out.x = c.x + px * b.cos + pz * b.sin;
  out.z = c.z - px * b.sin + pz * b.cos;
  return out;
}

/** Highest collider top that can be stood on (or stepped onto) at the feet position. */
export function standingTop(near: Iterable<CylinderCollider>, pos: THREE.Vector3): number {
  let top = -Infinity;
  for (const c of near) if (over(c, pos.x, pos.z, 0.9) && pos.y >= c.top - 0.45) top = Math.max(top, c.top);
  return top;
}

/**
 * Push a vertical capsule (feet at `pos`, given height) out of colliders and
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
    if (c.top - pos.y < 0.45 && vel.y <= 0.1) continue; // step-up handled by standingTop
    const hit = overlap(c, pos.x, pos.z, r);
    if (!hit) continue;
    const { nx, nz } = hit;
    pos.x = hit.x;
    pos.z = hit.z;
    const vn = vel.x * nx + vel.z * nz;
    if (vn < 0) {
      vel.x -= vn * nx;
      vel.z -= vn * nz;
    }
  }
}
