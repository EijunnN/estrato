import { PETRO_MACHINES } from "./machines";
import { PETRO_TYPES, type PetroType } from "./types";

/**
 * What the models of G11 and the game agree on, written once: the meshes of each machine, where its cable lands and
 * where its moving part turns. tools/petro/ports.ts writes it into the Blender scripts, so a flange, a belt mouth or
 * an insulator is modeled exactly where the game joins a pipe, a belt or a cable.
 */
type Extra = "rotor" | "lamp" | "level";
const EXTRAS: Record<PetroType, readonly Extra[]> = {
  oil_pump: ["rotor", "lamp"],
  oil_derrick: ["rotor", "lamp"],
  oil_platform: ["rotor", "lamp"],
  distiller: ["lamp"],
  cracker: ["rotor", "lamp"],
  fuel_refinery: ["rotor", "lamp"],
  polymer_plant: ["rotor", "lamp"],
  chem_plant: ["rotor", "lamp"],
  electrolyzer: ["lamp"],
  treatment: ["rotor", "lamp"],
  packager: ["rotor", "lamp"],
  unpackager: ["rotor", "lamp"],
  fuel_gen: ["rotor", "lamp"],
  gas_turbine: ["rotor", "lamp"],
  combined: ["rotor", "lamp"],
  tank2: ["level", "lamp"],
  tank3: ["level", "lamp"],
  tank4: ["level", "lamp"],
  booster: ["rotor", "lamp"],
  booster2: ["rotor", "lamp"],
  check_valve: [],
  flow_valve: ["rotor"],
  fluid_splitter: [],
  pipe_cross: [],
  flow_meter: ["lamp"],
  pipe_rack: [],
  fluid_dock: ["rotor", "lamp"],
  fuel_station: ["lamp"],
};
export const petroParts = (type: PetroType) => [`${type}_body`, ...EXTRAS[type].map((e) => `${type}_${e}`)];
export const hasPart = (type: PetroType, extra: Extra) => EXTRAS[type].includes(extra);

type Point = [x: number, y: number, z: number];
const r2 = (v: number) => Math.round(v * 100) / 100 + 0;
/** Where the cable lands: an insulator on a post at the back-left corner of the body (none: it takes no cable). */
export function cablePost(type: PetroType): Point | null {
  const def = PETRO_MACHINES[type];
  if (!def.maxLinks) return null;
  const k = def.radius * 0.62;
  return [r2(-k), r2(Math.min(def.height * 0.55, 4.2) + 1.2), r2(-k)];
}

/** Where the moving part sits and turns (its mesh is modeled around its own origin). */
const PIVOTS: Partial<Record<PetroType, Point>> = {
  oil_pump: [0, 4.6, 0],
  oil_derrick: [0, 6, 0],
  oil_platform: [-4.5, 13.5, 3.5],
  cracker: [2.2, 9.2, -1.6],
  fuel_refinery: [-2.6, 2.1, 2.4],
  polymer_plant: [0, 3.4, 2.2],
  chem_plant: [-1.6, 5.2, 0.6],
  treatment: [0, 2.9, 0],
  packager: [0, 2.3, 0.4],
  unpackager: [0, 2.3, 0.4],
  fuel_gen: [0, 3.1, 2.6],
  gas_turbine: [0, 3.3, 3.9],
  combined: [-4.2, 7.4, 4.6],
  booster: [0, 1.75, 0],
  booster2: [0, 2.3, 0],
  flow_valve: [0, 1.95, 0],
  fluid_dock: [2.2, 5.6, 0],
};
export const pivot = (type: PetroType): Point => PIVOTS[type] ?? [0, 0, 0];

/** How a tank's level gauge grows: from this height, this tall when full (its mesh is 1 m tall, origin at its foot). */
export const GAUGE: Partial<Record<PetroType, [y: number, tall: number]>> = {
  tank2: [1.4, 5.6],
  tank3: [1.8, 10.5],
  tank4: [2, 13.5],
};
export const PETRO_LAYOUT = PETRO_TYPES.map((type) => ({ type, parts: petroParts(type), cable: cablePost(type) }));
