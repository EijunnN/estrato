/** Item & resource registry. Data-driven so future ores/parts are just entries. */

/** resource: gathered; part: made and used up building; machine: a placeable kit (see machines.ts). */
export type ItemKind = "resource" | "part" | "machine";

/** An item as written in the table below (its id is its key). */
interface ItemBody {
  name: string;
  /** Short label for tight UI (wrist screen, slots). */
  short: string;
  description: string;
  kind: ItemKind;
  stackSize: number;
  /** UI accent color (hex). */
  color: string;
  /** Energy released when burned (MJ per unit). Undefined = not a fuel. */
  fuelMJ?: number;
}

const DEFS = {
  ferrite_ore: {
    name: "Mena de Ferrita",
    short: "Ferrita",
    description: "Roca densa con vetas metálicas. Base de casi toda la industria.",
    kind: "resource",
    stackSize: 100,
    color: "#e0773a",
  },
  coal: {
    name: "Carbón",
    short: "Carbón",
    description: "Antracita negra y brillante. El combustible más denso: un bloque mueve un generador mucho tiempo.",
    kind: "resource",
    stackSize: 100,
    color: "#383c44",
    fuelMJ: 120,
  },
  branches: {
    name: "Ramas",
    short: "Ramas",
    description: "Madera seca del suelo o de los árboles que talas. Combustible básico para generadores.",
    kind: "resource",
    stackSize: 200,
    color: "#b58a55",
    fuelMJ: 15,
  },
  logs: {
    name: "Troncos",
    short: "Troncos",
    description: "Madera maciza de árboles talados. Arde mucho más que las ramas. Los árboles no vuelven a crecer.",
    kind: "resource",
    stackSize: 100,
    color: "#8a5a32",
    fuelMJ: 70,
  },
  ferrite_ingot: {
    name: "Lingote de Ferrita",
    short: "Ling. Ferrita",
    description: "Ferrita fundida y colada en barras. Material de las máquinas más avanzadas.",
    kind: "part",
    stackSize: 100,
    color: "#d9a066",
  },
  copper_ore: {
    name: "Mena de Cobre",
    short: "Cobre",
    description: "Roca oscura con vetas de malaquita verde. Fundida da cobre, el metal de la electrónica.",
    kind: "resource",
    stackSize: 100,
    color: "#48b89a",
  },
  copper_ingot: {
    name: "Lingote de Cobre",
    short: "Ling. Cobre",
    description: "Cobre fundido en barras: blando y conductor. Con ferrita se ensambla en circuitos.",
    kind: "part",
    stackSize: 100,
    color: "#e37e4a",
  },
  steel_beam: {
    name: "Viga de Acero",
    short: "Viga",
    description: "Perfil en H de acero: ferrita aleada con carbón en el ensamblador. Estructura pesada.",
    kind: "part",
    stackSize: 100,
    color: "#7d8ea3",
  },
  circuit: {
    name: "Circuito",
    short: "Circuito",
    description: "Placa con pistas de cobre sobre un soporte de ferrita. La base de toda máquina inteligente.",
    kind: "part",
    stackSize: 100,
    color: "#4ad98b",
  },
  cable: {
    name: "Cable",
    short: "Cable",
    description:
      "Rollo de 4 m de cable conductor. Une un generador con una máquina: cuanto más lejos, más rollos (máx. 30 m por tramo).",
    kind: "part",
    stackSize: 100,
    color: "#e8b04a",
  },
  extractor: {
    name: "Extractor",
    short: "Extractor",
    description:
      "Perforadora automática. Se ancla sobre un yacimiento (ferrita, carbón o cobre) y extrae su mineral mientras tenga energía.",
    kind: "machine",
    stackSize: 10,
    color: "#ffb43a",
  },
  generator: {
    name: "Generador de combustión",
    short: "Generador",
    description: "Quema ramas, troncos o carbón y alimenta a las máquinas que conectes con cable.",
    kind: "machine",
    stackSize: 10,
    color: "#ff6a3a",
  },
  pole: {
    name: "Poste eléctrico",
    short: "Poste",
    description: "Mástil de ferrita con aisladores. Lleva la energía lejos tramo a tramo: hasta 4 cables por poste.",
    kind: "machine",
    stackSize: 50,
    color: "#7fd6ff",
  },
  belt: {
    name: "Cinta transportadora",
    short: "Cinta",
    description:
      "Tramo de cinta de 2 m. Une la salida de una máquina con la entrada de otra y lleva los objetos solos; en el suelo se apoya en soportes.",
    kind: "part",
    stackSize: 200,
    color: "#d9a441",
  },
  smelter: {
    name: "Fundidora",
    short: "Fundidora",
    description: "Horno eléctrico. Funde mena de ferrita o de cobre en lingotes mientras su red tenga energía.",
    kind: "machine",
    stackSize: 10,
    color: "#ff8f4a",
  },
  storage: {
    name: "Almacén",
    short: "Almacén",
    description: "Contenedor blindado compartido: lo que guarda cualquiera lo puede retirar el resto del equipo.",
    kind: "machine",
    stackSize: 10,
    color: "#9fb8cc",
  },
  splitter: {
    name: "Divisor",
    short: "Divisor",
    description:
      "Reparte una cinta de entrada entre hasta 3 salidas, por turnos; salta las que están llenas o sin cinta.",
    kind: "machine",
    stackSize: 20,
    color: "#5fe6ff",
  },
  merger: {
    name: "Unificador",
    short: "Unificador",
    description: "Junta hasta 3 cintas de entrada en una sola salida, por turnos, sin dar prioridad a ninguna.",
    kind: "machine",
    stackSize: 20,
    color: "#ffb347",
  },
  assembler: {
    name: "Ensamblador",
    short: "Ensamblador",
    description:
      "Taller eléctrico de 2 entradas: elige una receta y une dos ingredientes en una pieza (vigas, circuitos).",
    kind: "machine",
    stackSize: 10,
    color: "#6ec8ff",
  },
} satisfies Record<string, ItemBody>;

export type ItemId = keyof typeof DEFS;
export interface ItemDef extends ItemBody {
  id: ItemId;
}

export const ITEMS = Object.fromEntries(Object.entries(DEFS).map(([id, def]) => [id, { id, ...def }])) as Record<
  ItemId,
  ItemDef
>;

/** True for a real item id (never a prototype key like "toString"): use on anything from the network. */
export const isItemId = (x: unknown): x is ItemId => typeof x === "string" && Object.hasOwn(ITEMS, x);
