import { WORLD } from "../data/constants";
import type { WorldGen } from "../world/worldgen";

/** Two current peaks per room day, with a persistent baseline current. */
export function tide(day: number) {
  return 0.75 + 0.25 * Math.cos(day * 4 * Math.PI);
}

/** Check the submerged scoop track and both hulls, in the same frame as the rotating ghost. */
export function fitsHydro(world: Pick<WorldGen, "height">, x: number, z: number, rot: number) {
  const c = Math.cos(rot),
    s = Math.sin(rot);
  for (const v of [-4.3, -3, -1.6, -1.3, 0, 1.3, 1.6, 3, 4.3]) {
    const rotor = Math.abs(v) < 1.6;
    const span = rotor ? 2 : 5;
    for (let u = -span; u <= span; u++) {
      if (world.height(x + u * c + v * s, z - u * s + v * c) > WORLD.SEA_LEVEL - (rotor ? 1 : 0.6)) return false;
    }
  }
  return true;
}
