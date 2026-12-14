import type { PhaseDef } from "../campaign/phases";
import { localizePhase } from "../campaign/phaseText";
import type { ItemBody, ItemId } from "../data/items";
import type { TechDef } from "../data/tech";
import { EN_MODULES, EN_ORBITAL } from "../i18n/catalog/en/campaign/orbit";
import { localizeText } from "../i18n/localize";
import type { Inventory } from "../net/protocol";

function part(name: string, description: string, color: string): ItemBody {
  return { name, short: name, description, color, kind: "part", stackSize: 100 };
}
export const minerals = {
  platinum: part("Platino espacial", "Metal orbital para aleaciones y sensores.", "#cee9ff"),
  osmium: part("Osmio", "Metal denso para la fundidora orbital.", "#799bdf"),
  void_crystal: part("Cristal de vacío", "Cristal óptico para matrices y lentes.", "#bd95ff"),
  space_ice: part("Hielo orbital", "Suministro del refinador de vacío.", "#74eaff"),
  dark_shard: part("Fragmento oscuro", "Muestra para el laboratorio orbital.", "#df79ff"),
};
export const goods = {
  ...minerals,
  orbital_alloy: part("Aleación orbital", "Fundidora de microgravedad · platino y osmio.", "#ffc479"),
  void_matrix: part("Matriz de vacío", "Refinador · hielo orbital y cristal de vacío.", "#82ffde"),
  gravity_lens: part("Lente gravitacional", "Laboratorio · matriz y cristal de vacío.", "#93c5ff"),
  singular_sensor: part("Sensor de singularidad", "Ensamblador · lente y aleación orbital.", "#ffc878"),
  dark_core: part("Núcleo oscuro", "Laboratorio · fragmentos oscuros y matriz de vacío.", "#bc85ff"),
};
export const orbitTech: TechDef = {
  id: "orbit",
  name: "Exploración orbital",
  description: "Fase 8 · Abre el control de vuelo con O.",
  requires: ["gravity"],
  cost: {},
  col: 2,
  row: 2,
};
export const goals = {
  spaceport: "O junto a un poste · Construye el puerto y ensambla Aurora",
  dock: "Embarca en Aurora, carga combustible y viaja a la estación",
  eva: "Cruza una esclusa con el traje EVA",
  rock: "V escanear · E extraer en un asteroide",
  spacework: "Produce un componente en órbita",
  convoy: "Completa una ruta automática de carga",
  scope: "Construye el observatorio gravitacional",
};
export type Deed = keyof typeof goals;
export const orbitalPhase: PhaseDef = localizePhase(
  {
    n: 8,
    name: "Más allá de la atmósfera",
    objectives: (Object.keys(goals) as Deed[]).map((id, i) => ({
      id,
      name: [
        "Puerto Estrato",
        "Acoplamiento",
        "Paseo espacial",
        "Minería orbital",
        "Microgravedad",
        "Puente logístico",
        "Observatorio",
      ][i]!,
      hint: goals[id],
    })),
    cargo: { orbital_alloy: 4, gravity_lens: 2, singular_sensor: 2, dark_core: 1 },
  },
  EN_ORBITAL,
);
export const portCost: Inventory = { heavy_frame: 24, superconductor: 16, antigrav_core: 4, quantum_core: 6 };
export const shipCost: Inventory = { warp_engine: 2, orbital_module: 4, field_stabilizer: 6 };
export type Kind =
  | ("deck" | "hull" | "glass" | "tube" | "hab" | "lock" | "dock" | "ring" | "antenna")
  | ("solar" | "radiator" | "extractor" | "smelt" | "refine" | "lab" | "assemble" | "scope");
export const modules: Record<Kind, string> = localizeText(
  "modules",
  {
    deck: "Cimiento orbital",
    hull: "Panel de casco",
    glass: "Ventana panorámica",
    tube: "Pasillo presurizado",
    hab: "Hábitat",
    lock: "Esclusa",
    dock: "Acoplador",
    ring: "Anillo gravitatorio",
    antenna: "Antena",
    solar: "Panel solar",
    radiator: "Radiador",
    extractor: "Extractor + dron",
    smelt: "Fundidora de microgravedad",
    refine: "Refinador de vacío",
    lab: "Laboratorio orbital",
    assemble: "Ensamblador espacial",
    scope: "Observatorio",
  },
  { en: EN_MODULES },
);
export function cost(k: Kind): Inventory {
  if (k === "scope") return { singular_sensor: 2, dark_core: 1, orbital_alloy: 3 };
  if (k === "extractor") return { heavy_frame: 2, drone: 1 };
  if (["deck", "glass", "hull", "tube", "lock", "hab", "dock"].includes(k)) return { steel_beam: 2 };
  return { heavy_frame: 2, circuit: 4 };
}
export const processes: Partial<Record<Kind, [ItemId, Inventory][]>> = {
  smelt: [["orbital_alloy", { platinum: 1, osmium: 1 }]],
  refine: [["void_matrix", { space_ice: 1, void_crystal: 1 }]],
  lab: [
    ["gravity_lens", { void_matrix: 1, void_crystal: 1 }],
    ["dark_core", { void_matrix: 1, dark_shard: 2 }],
    ["deep_nav", { field_data: 20, dark_core: 1, quantum_core: 2 }],
  ],
  assemble: [
    ["singular_sensor", { gravity_lens: 1, orbital_alloy: 1 }],
    ["deep_probe", { singular_sensor: 1, orbital_alloy: 2, quantum_cpu: 2 }],
  ],
};
export const entries = (inv: Inventory) => Object.entries(inv) as [ItemId, number][];
export const fits = (inv: Inventory, bill: Inventory) => entries(bill).every(([id, n]) => (inv[id] ?? 0) >= n);
export function pay(inv: Inventory, bill: Inventory) {
  for (const [id, n] of entries(bill)) inv[id] = (inv[id] ?? 0) - n;
}
