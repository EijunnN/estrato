import type { WorldGen } from "../../shared/world/worldgen";
import type { Welcome } from "./Session";

/** Where the local player appears, facing `yaw`; `y` only when coming back (the floor they stood on). */
export interface SpawnPoint {
  x: number;
  z: number;
  yaw: number;
  y?: number;
}

/**
 * Where the player joins: back where they left the room (the server keeps it by name, saves v19+), or, the first
 * time, 3 m from the origin facing the starter ore field.
 */
export function spawnPoint(saved: Welcome["spawn"], world: Pick<WorldGen, "depositsNear">): SpawnPoint {
  if (saved) return { ...saved };
  const a = Math.random() * Math.PI * 2;
  const x = Math.cos(a) * 3;
  const z = Math.sin(a) * 3;
  const first = world.depositsNear(0, 0, 60)[0];
  return { x, z, yaw: first ? Math.atan2(-(first.x - x), -(first.z - z)) : 0 };
}
