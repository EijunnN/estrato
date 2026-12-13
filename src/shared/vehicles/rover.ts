import { ITEMS, type ItemId } from "../data/items";
import type { Inventory } from "../net/protocol";
export interface RoverState {
  id: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  steer: number;
  hue: number;
  driver: number | null;
  lights: boolean;
  fuel: Inventory;
  fuelMJ: number;
  trunk: Inventory;
  braking: boolean;
  /** A Hover Explorer (vehicles/hover.ts): it floats `alt` m over the surface and keeps its charge in fuelMJ. */
  kind?: "hover";
  alt?: number;
}
export type SavedRover = Omit<RoverState, "speed" | "steer" | "driver" | "braking">;
export const parked = { speed: 0, steer: 0, driver: null, braking: false };
/**
 * The cab in the rover's frame (tools/blender/rover_model.py: nose -Z): from the dashboard back to the rear wall,
 * between the doors, under the roof and above the underbody. SEAT is where the driver's feet-origin sits in it (a
 * bucket seat sunk into the deck: only head, shoulders and arms show through the glass).
 */
export const CAB = { x: [-0.76, 0.76], y: [0.44, 2.07], z: [-0.885, 0.45] } as const;
export const SEAT = { x: 0, y: 0.6, z: -0.05 } as const;
export const TRUNK = 600;
export const TANK = 100;
export const units = (inv: Inventory) => Object.values(inv).reduce((n, v) => n + v, 0);
export const fuelValue = (i: ItemId) =>
  i === "antimatter" || i === "fusion_cell" ? 0 : i === "power_cell" ? 240 : (ITEMS[i].fuelMJ ?? 0);
export const entries = (inv: Inventory) => Object.entries(inv) as [ItemId, number][];
export const energy = (r: RoverState) => entries(r.fuel).reduce((n, [i, q]) => n + fuelValue(i) * q, r.fuelMJ);
export function burn(r: RoverState, meters: number) {
  const cost = meters * 0.075;
  if (cost > energy(r)) return false;
  while (r.fuelMJ < cost) {
    const next = entries(r.fuel).find(([i, q]) => q > 0 && fuelValue(i) > 0);
    if (!next) return false;
    r.fuel[next[0]] = next[1] - 1;
    r.fuelMJ += fuelValue(next[0]);
  }
  r.fuelMJ -= cost;
  return true;
}
