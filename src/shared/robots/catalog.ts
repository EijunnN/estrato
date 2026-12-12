import { type MachineDef, type MachineType, machine } from "../data/catalog/machineDef";
import type { ItemBody } from "../data/items";
import type { Recipe } from "../data/recipes";

/** Robotics (unlocked by "Robótica de Obra"): the roboport and the construction mini-drones it houses. */
export const ROBOT_ITEMS = {
  roboport: {
    name: "Torre robótica",
    short: "Torre robot",
    description:
      "Colmena de mini-drones constructores: con energía y drones, monta los planos que estampes a 72 m con los materiales de los almacenes de su zona, desmonta lotes y repone tu inventario. 150 kW.",
    kind: "machine",
    stackSize: 5,
    color: "#5cf0ff",
  },
  constructor_bot: {
    name: "Mini-dron constructor",
    short: "Mini-dron",
    description:
      "Dron de obra con soldador de plasma. Se carga en una torre robótica (hasta 8): cada uno coloca piezas, las desmonta o te lleva hasta 40 unidades por viaje.",
    kind: "part",
    stackSize: 20,
    color: "#ffb347",
  },
} satisfies Record<string, ItemBody>;

export const ROBOT_RECIPES: Recipe[] = [
  {
    ...{ id: "roboport", tech: "robotics", category: "logistics", output: "roboport", count: 1, seconds: 10 },
    inputs: { heavy_frame: 6, quantum_cpu: 4, power_cell: 8, steel_beam: 16, circuit: 16 },
  },
  {
    ...{ id: "constructor_bot", tech: "robotics", category: "logistics", output: "constructor_bot", count: 1 },
    inputs: { power_cell: 1, titanium_ingot: 2, circuit: 3 },
    seconds: 4,
  },
];

/** `capacity`: the mini-drones it houses. It draws its 150 kW whenever it has any (and is not paused). */
export const ROBOT_MACHINES = {
  roboport: machine({
    ...{ type: "roboport", item: "roboport", name: "Torre robótica", radius: 2.6, height: 9 },
    ...{ drawKW: 150, capacity: 8, maxLinks: 2 },
  }),
} satisfies Partial<Record<MachineType, MachineDef>>;
