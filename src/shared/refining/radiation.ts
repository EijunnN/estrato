import type { MachineState } from "../net/protocol";
import type { WorldGen } from "../world/worldgen";

/**
 * Radiation: around uranium deposits, always, and around a working reactor. Inside its radius a player without the
 * R-7 respirator is harmed as in toxic air (survival/HazardSystem.ts); the respirator stops it completely.
 */
export const RADIATION = {
  /** Reach of a uranium deposit's aura and of a working reactor's (m, from their centers). */
  URANIUM_RADIUS: 14,
  REACTOR_RADIUS: 18,
  /** Nuclear waste glows softly: this far around whatever stores it, and on whoever carries it (0..1 strength). */
  WASTE_RADIUS: 6,
  WASTE_STRENGTH: 0.3,
};

/** 0..1, strongest at the source and fading to its edge (0 outside). */
const fall = (d: number, r: number) => (d < r ? Math.max(0.15, 1 - d / r) : 0);

/** Radiation from uranium deposits at (x, z). */
export function uraniumRadiation(world: Pick<WorldGen, "depositsNear">, x: number, z: number): number {
  let v = 0;
  for (const d of world.depositsNear(x, z, RADIATION.URANIUM_RADIUS))
    if (d.type === "uranium") v = Math.max(v, fall(Math.hypot(d.x - x, d.z - z), RADIATION.URANIUM_RADIUS));
  return v;
}

/** Radiation from working reactors at (x, z). */
export function reactorRadiation(
  machines: Iterable<Pick<MachineState, "type" | "x" | "z" | "working">>,
  x: number,
  z: number,
): number {
  let v = 0;
  for (const m of machines)
    if (m.type === "reactor" && m.working)
      v = Math.max(v, fall(Math.hypot(m.x - x, m.z - z), RADIATION.REACTOR_RADIUS));
  return v;
}

type Holder = Pick<MachineState, "type" | "x" | "z" | "working"> & Partial<Pick<MachineState, "items" | "output">>;

/** Soft radiation from nuclear waste kept in storages (and in a stopped reactor's vault) at (x, z). */
export function wasteRadiation(machines: Iterable<Holder>, x: number, z: number): number {
  let v = 0;
  for (const m of machines)
    if ((m.items?.nuclear_waste ?? 0) + (m.output?.nuclear_waste ?? 0) > 0)
      v = Math.max(v, fall(Math.hypot(m.x - x, m.z - z), RADIATION.WASTE_RADIUS) * RADIATION.WASTE_STRENGTH);
  return v;
}

/** Radiation at any point: uranium deposits of `world`, the working reactors and the stored waste among `machines()`. */
export const radiationField =
  (world: Pick<WorldGen, "depositsNear">, machines: () => Iterable<Holder>) => (x: number, z: number) =>
    Math.max(uraniumRadiation(world, x, z), reactorRadiation(machines(), x, z), wasteRadiation(machines(), x, z));
