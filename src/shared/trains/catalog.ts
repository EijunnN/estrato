import type { ItemBody } from "../data/items";
import type { Recipe } from "../data/recipes";

/** The railway (unlocked by "Red Ferroviaria"): track, stations and the electric train. */
export const TRAIN_ITEMS = {
  rail: {
    name: "Vía férrea",
    short: "Vía",
    description:
      "Raíles de acero sobre traviesas: cada vía cubre 6 m. Une estaciones y pilares en curvas suaves de 8 a 48 m por tramo; cada pilar cuesta una vía más.",
    kind: "part",
    stackSize: 200,
    color: "#c9b48a",
  },
  train_station: {
    name: "Estación de tren",
    short: "Estación",
    description:
      "Andén techado con 2 bocas de vía y 2 de cinta. En CARGA llena los trenes de su línea con lo que le llega por cinta; en DESCARGA saca por cinta lo que le traen. Consume 150 kW mientras carga o descarga.",
    kind: "machine",
    stackSize: 5,
    color: "#ffb347",
  },
  train: {
    name: "Tren eléctrico",
    short: "Tren",
    description:
      "Locomotora eléctrica con un vagón blindado de 300 unidades. Se despliega en una estación y recorre sola las vías de su línea entre estaciones de carga y de descarga. Con E te subes a la cabina.",
    kind: "part",
    stackSize: 2,
    color: "#ff8a2a",
  },
} satisfies Record<string, ItemBody>;

/** Their blueprints (Fabricar › Logística), unlocked by "trains". */
export const TRAIN_RECIPES: Recipe[] = [
  {
    ...{ id: "rail", tech: "trains", category: "logistics", output: "rail", count: 4, seconds: 2 },
    inputs: { steel_beam: 2, ferrite_ingot: 2 },
  },
  {
    ...{ id: "train_station", tech: "trains", category: "logistics", output: "train_station", count: 1, seconds: 8 },
    inputs: { steel_beam: 12, circuit: 8, titanium_ingot: 8, power_cell: 2 },
  },
  {
    ...{ id: "train", tech: "trains", category: "logistics", output: "train", count: 1, seconds: 10 },
    inputs: { power_cell: 4, steel_beam: 10, titanium_ingot: 8, circuit: 8 },
  },
];
