import * as THREE from "three";
import { WORLD } from "../../shared/data/constants";
import { BUILD_REACH } from "../../shared/data/machines";
import { type StructureState, surfaceHeight } from "../../shared/data/structures";
import type { Ground } from "./streaming/Ground";

/**
 * The point under the crosshair on the ground, the water's surface or a foundation / ramp top (never one above the
 * ray: under an upper floor it finds the floor below), clamped to build reach around `from`.
 */
export function groundAim(
  camera: THREE.Camera,
  ground: Ground,
  from: { x: number; z: number },
  floors: readonly StructureState[] = [],
  o = new THREE.Vector3(),
  d = new THREE.Vector3(),
): { x: number; y: number; z: number } {
  camera.getWorldPosition(o);
  camera.getWorldDirection(d);
  const sea = { height: (x: number, z: number) => Math.max(ground.height(x, z), WORLD.SEA_LEVEL) };
  let x = o.x + d.x * BUILD_REACH;
  let z = o.z + d.z * BUILD_REACH;
  let y: number | null = null;
  for (let t = 1.5; t <= BUILD_REACH && y === null; t += 0.2) {
    const px = o.x + d.x * t;
    const pz = o.z + d.z * t;
    const h = surfaceHeight(sea, floors, px, pz, o.y + d.y * t + 0.3);
    if (o.y + d.y * t <= h) [x, z, y] = [px, pz, h];
  }
  const dx = x - from.x;
  const dz = z - from.z;
  const len = Math.hypot(dx, dz);
  const max = BUILD_REACH - 0.5;
  if (len <= max && y !== null) return { x, y, z };
  if (len > max) [x, z] = [from.x + (dx / len) * max, from.z + (dz / len) * max];
  return { x, y: surfaceHeight(sea, floors, x, z, y ?? o.y), z };
}
