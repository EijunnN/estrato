import type * as THREE from "three";
import { PLAYER } from "../../shared/data/constants";
import type { CylinderCollider } from "../world/physics/Colliders";

/** Where a circle must move to clear a collider, and the way it was pushed. */
const out = { x: 0, z: 0, nx: 0, nz: 0 };

/** Whether (x, z) is over the collider, shrunk to `share` of its size (floors: all of it, and a hair more). */
function over(c: CylinderCollider, x: number, z: number, share: number) {
  const dx = x - c.x;
  const dz = z - c.z;
  const b = c.box;
  if (!b) {
    const radius = Math.hypot(dx, dz);
    const gap = c.stairwell;
    if (gap && radius > gap.inner) {
      const theta = gap.end - Math.atan2(dx, dz);
      if (theta - Math.floor(theta / (2 * Math.PI)) * 2 * Math.PI < gap.arc) return false;
    }
    return radius < c.radius * (c.full ? 1 : share);
  }
  const [hx, hz] = c.full ? [b.hx + 0.02, b.hz + 0.02] : [b.hx * share, b.hz * share];
  return Math.abs(dx * b.cos - dz * b.sin) < hx && Math.abs(dx * b.sin + dz * b.cos) < hz;
}

/** The collider's top over (x, z): a ramp's slope there (clamped to its ends), else its flat top. */
export function topAt(c: CylinderCollider, x: number, z: number): number {
  const r = c.ramp;
  const b = c.box;
  if (!r || !b) return c.top;
  const lz = (x - c.x) * b.sin + (z - c.z) * b.cos;
  const t = Math.min(1, Math.max(0, (lz + b.hz) / (2 * b.hz)));
  return r.low + (r.high - r.low) * t;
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

/** Speed up `vel` toward `wish` (horizontal, length ≤ 1) up to `maxSpeed`, never past it (Quake-style). */
export function accelerate(vel: THREE.Vector3, wish: THREE.Vector3, maxSpeed: number, accel: number, dt: number) {
  const len = Math.hypot(wish.x, wish.z);
  if (len === 0) return;
  const wishSpeed = maxSpeed * len;
  const [dx, dz] = [wish.x / len, wish.z / len];
  const add = wishSpeed - (vel.x * dx + vel.z * dz);
  if (add <= 0) return;
  const a = Math.min(accel * wishSpeed * dt * 0.2, add);
  vel.x += dx * a;
  vel.z += dz * a;
}

/** Highest collider top that can be stood on (or stepped onto) at the feet position. */
export function standingTop(near: Iterable<CylinderCollider>, pos: THREE.Vector3): number {
  let top = -Infinity;
  for (const c of near) {
    if (c.ladder || !over(c, pos.x, pos.z, 0.9)) continue;
    const t = topAt(c, pos.x, pos.z);
    if (pos.y >= t - 0.45) top = Math.max(top, t);
  }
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
  dt = 0,
) {
  const r = PLAYER.RADIUS;
  let boarding = false;
  for (const c of near) {
    if (c.tread || c.ladder) continue;
    const top = topAt(c, pos.x, pos.z); // up a ramp, only the slope just ahead counts
    const bottom = c.ramp?.depth === undefined ? c.bottom : top - c.ramp.depth;
    if (pos.y >= top - 0.05 || pos.y + height <= bottom) continue;
    if (c.full && pos.y > bottom && over(c, pos.x, pos.z, 1)) {
      // Inside a floor (one was built where the player stood): climb onto it rather than squeeze out sideways.
      pos.y = top;
      vel.y = Math.max(vel.y, 0);
      continue;
    }
    // Pull up while pressing into a floating deck's open end, within arm's reach.
    // Keep the side rails solid and leave ordinary jumps and step heights alone.
    if (c.boarding && c.box && top - pos.y <= height && vel.y <= 0.1) {
      const { cos, sin, hx, hz } = c.box;
      const dx = pos.x - c.x,
        dz = pos.z - c.z;
      const z = dx * sin + dz * cos;
      if (Math.abs(dx * cos - dz * sin) < hx - r && Math.abs(z) < hz + r && z * (vel.x * sin + vel.z * cos) < 0) {
        pos.y = Math.min(top, pos.y + 4 * dt);
        vel.y = 0;
        boarding = true;
        if (pos.y >= top) continue;
      }
    }
    if (top - pos.y < 0.45 && vel.y <= 0.1) continue; // step-up handled by standingTop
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
  return boarding;
}
