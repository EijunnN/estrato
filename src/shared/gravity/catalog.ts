import { type ItemPort, machine } from "../data/catalog/machineDef";
import type { ItemBody } from "../data/items";
import type { Cost, Recipe } from "../data/recipes";
import { RECEIVER_DEPLOY, RECEIVER_ITEMS, RECEIVER_MACHINES, RECEIVER_RECIPES } from "../horizon/receiver";
import { PLANTS } from "../physics/energy";
import { GEAR_RECIPES, GRAVITY_GEAR } from "./gear";

/** G6 · Ingeniería gravitacional: the graviton chain, its machines and what they cost. Pure data. */

function part(name: string, short: string, description: string, color: string, stackSize = 100): ItemBody {
  return { kind: "part", name, short, description, color, stackSize };
}
function kit(name: string, short: string, description: string): ItemBody {
  return { kind: "machine", name, short, description, color: "#b59cff", stackSize: 5 };
}
export const GRAVITY_ITEMS = {
  graviton: part(
    "Cristal gravitónico",
    "Gravitón",
    "Materia estabilizada cristalizada en un campo intenso. La base de toda la ingeniería gravitacional.",
    "#b48bff",
  ),
  grav_coil: part(
    "Bobina gravitacional",
    "Bobina G",
    "Devanado superconductor alrededor de un cristal gravitónico. Curva el campo a su alrededor.",
    "#7fb4ff",
  ),
  field_stabilizer: part(
    "Estabilizador de campo",
    "Estabilizador",
    "Mantiene un campo gravitacional quieto y frío. Lo piden plataformas, conductos y vehículos.",
    "#6ff2e0",
  ),
  antigrav_core: part(
    "Núcleo antigravitacional",
    "Núcleo AG",
    "Anula el peso de lo que sostiene. El corazón de anclajes, arneses y del Hover Explorer.",
    "#c9a6ff",
    50,
  ),
  warp_engine: part(
    "Motor de distorsión gravitatoria",
    "Motor D",
    "Pliega la gravedad delante de una nave. La estación lo necesita para la nave de tránsito.",
    "#ff8fe6",
    10,
  ),
  graviton_synth: kit(
    "Sintetizador gravitónico",
    "Sintetizador G",
    "Cristaliza materia estabilizada y superconductores en cristales gravitónicos. Requiere 6 MW.",
  ),
  field_forge: kit(
    "Forja de campos",
    "Forja",
    "Ensambla en suspensión bobinas, estabilizadores, núcleos y motores de distorsión. Requiere 3,2 MW.",
  ),
  gravity_field: kit(
    "Generador de campo gravitacional",
    "Generador G",
    "Altera la gravedad a su alrededor: reducida, casi cero o sustentación. Gasta según radio y modo.",
  ),
  grav_anchor: kit(
    "Anclaje gravitacional",
    "Anclaje G",
    "Sostiene hasta 24 cimientos antigravitacionales a 48 m. Sin energía los bloquea en su sitio: nada cae.",
  ),
  grav_coupler: kit(
    "Acoplador gravitacional",
    "Acoplador G",
    "Envía materiales a otro acoplador del mismo canal a menos de 120 m. Gasta más cuanto más lejos.",
  ),
  grav_lift: kit(
    "Elevador gravitacional",
    "Elevador G",
    "Columna de energía que sube y baja jugadores hasta 48 m. Salta para subir, agáchate para bajar.",
  ),
  hover_pad: kit(
    "Estación de recarga",
    "Recarga",
    "Recarga las celdas del Hover Explorer aparcado encima desde la red eléctrica.",
  ),
  ...GRAVITY_GEAR,
  ...RECEIVER_ITEMS,
} satisfies Record<string, ItemBody>;

export type Gravity =
  | "graviton_synth"
  | "field_forge"
  | "gravity_field"
  | "grav_anchor"
  | "grav_coupler"
  | "grav_lift"
  | "hover_pad";

function ins(n: number): ItemPort[] {
  const ports: ItemPort[] = [];
  for (let i = 0; i < n; i++) ports.push({ kind: "in", x: (i - (n - 1) / 2) * 1.6, y: 0.9, z: -2.6, yaw: Math.PI });
  return n ? [...ports, { kind: "out", x: 0, y: 0.9, z: 2.6, yaw: 0 }] : ports;
}
function def(type: Gravity, drawKW: number, height: number, radius: number, inputs: number) {
  const name = GRAVITY_ITEMS[type].name;
  return machine({ type, item: type, name, drawKW, height, radius, capacity: 40, ports: ins(inputs), maxLinks: 2 });
}
export const GRAVITY_MACHINES = {
  graviton_synth: def("graviton_synth", 6000, 7.2, 2.95, 2),
  field_forge: def("field_forge", 3200, 6.4, 3.6, 3),
  gravity_field: def("gravity_field", 2400, 5.4, 2.1, 0),
  grav_anchor: def("grav_anchor", 1600, 6, 1.5, 0),
  grav_coupler: {
    ...def("grav_coupler", 900, 4.6, 1.7, 0),
    ports: [
      { kind: "in", x: 0, y: 0.9, z: -1.5, yaw: Math.PI },
      { kind: "out", x: 0, y: 0.9, z: 1.5, yaw: 0 },
    ] satisfies ItemPort[],
  },
  grav_lift: def("grav_lift", 300, 3, 1.7, 0),
  hover_pad: def("hover_pad", 4000, 1.2, 3.2, 0),
};
/** Every machine of the post-campaign power and gravity tiers (machines.ts spreads them together). */
export const STELLAR_MACHINES = { ...PLANTS, ...GRAVITY_MACHINES, ...RECEIVER_MACHINES };
/** What each kit says when deployed from the inventory. */
export const GRAVITY_DEPLOY = Object.fromEntries(
  (Object.keys(GRAVITY_MACHINES) as Gravity[]).map((k) => [k, GRAVITY_ITEMS[k].description]),
) as Record<Gravity, string> & typeof RECEIVER_DEPLOY;
Object.assign(GRAVITY_DEPLOY, RECEIVER_DEPLOY);
export const isGravity = (type: string): type is Gravity => Object.hasOwn(GRAVITY_MACHINES, type);

function recipe(id: Gravity, inputs: Cost, seconds: number): Recipe {
  return {
    id,
    output: id,
    inputs,
    category:
      id === "graviton_synth" || id === "field_forge" ? "extraction" : id === "hover_pad" ? "power" : "logistics",
    tech: "gravity",
    seconds,
    count: 1,
  };
}
export const GRAVITY_RECIPES = [
  recipe("graviton_synth", { heavy_frame: 14, superconductor: 24, quantum_core: 4, stable_matter: 8 }, 12),
  recipe("field_forge", { heavy_frame: 16, superconductor: 16, quantum_cpu: 8, graviton: 6 }, 12),
  recipe("gravity_field", { heavy_frame: 6, grav_coil: 6, field_stabilizer: 2 }, 10),
  recipe("grav_anchor", { steel_beam: 12, grav_coil: 2, antigrav_core: 1 }, 8),
  recipe("grav_coupler", { heavy_frame: 4, grav_coil: 4, field_stabilizer: 2 }, 8),
  recipe("grav_lift", { steel_beam: 10, grav_coil: 3, field_stabilizer: 1 }, 8),
  recipe("hover_pad", { heavy_frame: 4, superconductor: 8, power_cell: 6 }, 8),
  ...GEAR_RECIPES,
  ...RECEIVER_RECIPES,
];
