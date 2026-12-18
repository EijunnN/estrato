import { HALF_PI, machine } from "../data/catalog/machineDef";
import type { Recipe } from "../data/recipes";
import { lanes, type Store } from "./types";

function warehouse(
  type: Store,
  name: string,
  radius: number,
  height: number,
  capacity: number,
  x: number,
  spacing: number,
) {
  const n = lanes[type];
  const ports = (kind: "in" | "out", s: number) =>
    Array.from({ length: n }, (_, i) => ({
      kind,
      x: s * x,
      y: 0.9,
      z: Math.round((i - (n - 1) / 2) * spacing * 100) / 100,
      yaw: s * HALF_PI,
    }));
  return machine({ type, item: type, name, radius, height, capacity, ports: [...ports("in", -1), ...ports("out", 1)] });
}
export const STORES = {
  storage2: warehouse("storage2", "Almacén industrial Mk2", 3.6, 5.85, 2400, 3.35, 1.6),
  storage3: warehouse("storage3", "Almacén logístico Mk3", 4.6, 8.65, 9600, 3.95, 1.5),
  storage4: warehouse("storage4", "Bóveda gravitacional Mk4", 6, 9.25, 38400, 4.65, 1.4),
};
export const STORE_RECIPES: Recipe[] = [
  {
    id: "storage2",
    category: "logistics",
    output: "storage2",
    count: 1,
    tech: "advanced_logistics",
    seconds: 8,
    inputs: { steel_beam: 16, circuit: 6, ferrite_ingot: 24 },
  },
  {
    id: "storage3",
    category: "logistics",
    output: "storage3",
    count: 1,
    tech: "manufacturing",
    seconds: 12,
    inputs: { heavy_frame: 6, polymer: 16, circuit: 16 },
  },
  {
    id: "storage4",
    category: "logistics",
    output: "storage4",
    count: 1,
    tech: "gravity",
    seconds: 18,
    inputs: { antigrav_core: 4, grav_coil: 12, quantum_cpu: 8, heavy_frame: 12 },
  },
];
