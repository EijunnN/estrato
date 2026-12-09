import type { ItemBody } from "../items";
import type { Recipe } from "../recipes";

/** Air logistics (unlocked by "Logística Aérea"): the drone port and the cargo drone it sends. */
export const DRONE_ITEMS = {
  drone_port: {
    name: "Puerto de drones",
    short: "Puerto dron",
    description:
      "Plataforma de aterrizaje con torre de control. En ENVÍO carga por cinta lo que su dron llevará a los puertos en RECEPCIÓN de su mismo canal; en RECEPCIÓN saca por cinta lo que le traen. Consume 120 kW mientras su dron vuela o se recarga.",
    kind: "machine",
    stackSize: 10,
    color: "#4fe0ff",
  },
  drone: {
    name: "Dron de carga",
    short: "Dron",
    description:
      "Cuadricóptero industrial de titanio. Se instala en un puerto de drones y lleva hasta 40 unidades de un objeto por viaje, por encima de colinas y fábricas.",
    kind: "part",
    stackSize: 5,
    color: "#ff9a4a",
  },
} satisfies Record<string, ItemBody>;

/** Their blueprints (Fabricar › Logística), unlocked by "drones". */
export const DRONE_RECIPES: Recipe[] = [
  {
    ...{ id: "drone_port", tech: "drones", category: "logistics", output: "drone_port", count: 1, seconds: 8 },
    inputs: { power_cell: 4, steel_beam: 10, circuit: 8, titanium_ingot: 8 },
  },
  {
    ...{ id: "drone", tech: "drones", category: "logistics", output: "drone", count: 1, seconds: 6 },
    inputs: { power_cell: 2, titanium_ingot: 4, circuit: 4 },
  },
];
