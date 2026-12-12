import type { ItemBody, ItemId } from "../data/items";
import type { Cost, Recipe, RecipeCategory } from "../data/recipes";
import type { TechId } from "../data/tech";

/** Refining and nuclear power: uranium, what the refinery makes and the four machines of the fluid industry. */
export const REFINING_ITEMS = {
  uranium_ore: {
    name: "Mena de Uranio",
    short: "Uranio",
    description:
      "Roca negra cuajada de cristales verdes que brillan solos. Aflora lejos de la base y es radiactiva: acércate con respirador.",
    kind: "resource",
    stackSize: 100,
    color: "#5cff6a",
  },
  polymer: {
    name: "Polímero industrial",
    short: "Polímero",
    description: "Láminas translúcidas de carbón polimerizado con gas en la refinería. Aislante, ligero y resistente.",
    kind: "part",
    stackSize: 100,
    color: "#bfeaff",
  },
  fuel_rod: {
    name: "Barra nuclear",
    short: "Barra",
    description:
      "Uranio enriquecido con gas y sellado en una vaina metálica: 3 600 MJ. Solo la quema el reactor nuclear.",
    kind: "part",
    stackSize: 20,
    color: "#7dff8a",
    fuelMJ: 3600,
  },
  nuclear_waste: {
    name: "Residuo radiactivo",
    short: "Residuo",
    description:
      "Lo que deja cada barra quemada en el reactor. Radiactivo a corta distancia, también en almacenes y en tu inventario: llévalo con respirador y reprocésalo en la refinería.",
    kind: "part",
    stackSize: 50,
    color: "#c8e63a",
  },
  plutonium_rod: {
    name: "Barra de plutonio",
    short: "Plutonio",
    description:
      "Residuo reprocesado con gas y vuelto a sellar: 5 400 MJ, vez y media una barra de uranio. Solo en el reactor.",
    kind: "part",
    stackSize: 20,
    color: "#a98cff",
    fuelMJ: 5400,
  },
  slag: {
    name: "Escoria mineral",
    short: "Escoria",
    description:
      "Subproducto vítreo del reprocesado y de las recetas alternativas de refinería. La fundidora saca un lingote de ferrita de cada dos.",
    kind: "part",
    stackSize: 100,
    color: "#6b5a4e",
  },
  fluid_tank: {
    name: "Tanque de fluido",
    short: "Tanque",
    description:
      "Depósito de 300 L con 4 tomas de tubería. Guarda agua o gas, el primero que le llegue: absorbe lo que sobra y lo devuelve cuando falta.",
    kind: "machine",
    stackSize: 10,
    color: "#7fd0ff",
  },
  gas_collector: {
    name: "Colector de gas",
    short: "Colector",
    description:
      "Compresor atmosférico: solo funciona dentro de una zona tóxica y, con energía, envía 120 L/min de gas estrático por su tubería.",
    kind: "machine",
    stackSize: 10,
    color: "#a0ff2e",
  },
  refinery: {
    name: "Refinería",
    short: "Refinería",
    description:
      "Planta química: lava mena con agua (+50 % de lingotes) o trata carbón y uranio con gas para hacer polímero y barras nucleares.",
    kind: "machine",
    stackSize: 10,
    color: "#ffcf4a",
  },
  reactor: {
    name: "Reactor nuclear",
    short: "Reactor",
    description:
      "3 MW con barras nucleares y 240 L/min de agua de refrigeración (dos bombas): sin agua se para por seguridad. Radiactivo mientras trabaja.",
    kind: "machine",
    stackSize: 5,
    color: "#4fb8ff",
  },
} satisfies Record<string, ItemBody>;

const ROWS: Array<[ItemId, RecipeCategory, Cost, number, TechId]> = [
  ["fluid_tank", "logistics", { steel_beam: 6, pipe: 6, copper_ingot: 4 }, 5, "refining"],
  ["gas_collector", "extraction", { steel_beam: 8, circuit: 6, titanium_ingot: 4, pipe: 4 }, 6, "refining"],
  ["refinery", "extraction", { steel_beam: 10, circuit: 8, titanium_ingot: 6, pipe: 6 }, 7, "refining"],
  ["reactor", "power", { steel_beam: 16, polymer: 16, circuit: 12, titanium_ingot: 12, power_cell: 6 }, 10, "nuclear"],
];

export const REFINING_RECIPES: Recipe[] = ROWS.map(([id, category, inputs, seconds, tech]) => ({
  ...{ id, tech, category, output: id, count: 1, inputs, seconds },
}));
