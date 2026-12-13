import { HALF_PI, type ItemPort, machine } from "../data/catalog/machineDef";
import type { ItemBody } from "../data/items";
import type { Cost, Recipe } from "../data/recipes";

function part(name: string, short: string, description: string, color: string): ItemBody {
  return { kind: "part", name, short, description, color, stackSize: 100 };
}
function kit(name: string, short: string, description: string): ItemBody {
  return { kind: "machine", name, short, description, color: "#83e4ff", stackSize: 5 };
}
export const SCIENCE_ITEMS = {
  iridium: part("Cristal de iridio", "Iridio", "Cristal profundo para bobinas superconductoras.", "#dda4ff"),
  helium3: part("Helio-3", "Helio-3", "Isótopo encapsulado para criogenia y aceleración.", "#82efff"),
  coolant: part(
    "Refrigerante criogénico",
    "Refrigerante",
    "Cartucho de gas licuado para la torre de refrigeración.",
    "#5cf5ff",
  ),
  superconductor: part(
    "Superconductor",
    "Superconductor",
    "Bobina de iridio y cobre para campos magnéticos intensos.",
    "#ffd071",
  ),
  exotic: part(
    "Materia exótica",
    "M. exótica",
    "Muestra del acelerador. Estabilízala en una cámara de contención.",
    "#c474ff",
  ),
  stable_matter: part(
    "Materia estabilizada",
    "Estabilizada",
    "Materia exótica confinada para el fabricador cuántico.",
    "#9575ff",
  ),
  quantum_core: part(
    "Núcleo cuántico",
    "Núcleo Q",
    "Unidad de investigación gravitatoria para enviar a la estación orbital.",
    "#78ffde",
  ),
  deep_drill: kit(
    "Extractor profundo",
    "Extr. profundo",
    "Sobre un yacimiento libre extrae iridio y helio-3 del subsuelo. Retira ambas salidas.",
  ),
  cryostat: kit(
    "Destilador criogénico",
    "Destilador",
    "Licúa gas estrático con helio-3. Lleva los cartuchos por cinta a una torre.",
  ),
  accelerator: kit(
    "Acelerador de partículas",
    "Acelerador",
    "Convierte helio-3 y superconductores en materia exótica. Requiere 2,4 MW y refrigeración.",
  ),
  containment: kit(
    "Cámara de contención",
    "Contención",
    "Estabiliza materia exótica en un campo magnético. Conecta agua y una torre.",
  ),
  quantum_fab: kit(
    "Fabricador cuántico",
    "Fabr. cuántico",
    "Ensambla núcleos cuánticos para el envío orbital. Requiere refrigeración.",
  ),
  cooling_tower: kit(
    "Torre de refrigeración",
    "Torre térmica",
    "Conecta una bomba y máquinas científicas a la misma red de agua. Carga refrigerante por cinta o a mano.",
  ),
};
function recipe(id: Science, inputs: Cost): Recipe {
  return {
    id,
    output: id,
    inputs,
    category: id === "cooling_tower" ? "power" : "extraction",
    tech: "physics",
    seconds: 8,
    count: 1,
  };
}
export const SCIENCE_RECIPES = [
  recipe("deep_drill", { heavy_frame: 6, titanium_ingot: 24, circuit: 16 }),
  recipe("cryostat", { heavy_frame: 4, polymer: 12, circuit: 12 }),
  recipe("cooling_tower", { steel_beam: 16, pipe: 8, polymer: 12 }),
  recipe("accelerator", { heavy_frame: 10, superconductor: 8, quantum_cpu: 4 }),
  recipe("containment", { heavy_frame: 6, superconductor: 4, polymer: 16 }),
  recipe("quantum_fab", { heavy_frame: 8, superconductor: 6, quantum_cpu: 6 }),
];
export type Science = "deep_drill" | "cryostat" | "accelerator" | "containment" | "quantum_fab" | "cooling_tower";
function lab(type: Science, drawKW: number, height: number, inputs: number) {
  const ports: ItemPort[] = [];
  for (let i = 0; i < inputs; i++)
    ports.push({ kind: "in", x: (i - (inputs - 1) / 2) * 1.6, y: 0.9, z: -2.6, yaw: Math.PI });
  if (type !== "cooling_tower") ports.push({ kind: "out", x: 0, y: 0.9, z: 2.6, yaw: 0 });
  return machine({
    type,
    item: type,
    name: SCIENCE_ITEMS[type].name,
    drawKW,
    height,
    radius: type === "accelerator" ? 3.6 : 2.95,
    capacity: 40,
    ports,
    maxLinks: 2,
    onDeposit: type === "deep_drill",
    tank: 40,
    pipeLinks: type === "cooling_tower" ? 4 : 2,
    pipePort: { x: 2.6, y: 1.2, z: 0, yaw: HALF_PI },
  });
}
export const LABS = {
  deep_drill: lab("deep_drill", 410, 6.6, 0),
  cryostat: lab("cryostat", 320, 5.8, 1),
  accelerator: lab("accelerator", 2400, 5.8, 2),
  containment: lab("containment", 650, 5.6, 1),
  quantum_fab: lab("quantum_fab", 900, 5.4, 3),
  cooling_tower: lab("cooling_tower", 180, 8, 1),
};
export const isLab = (type: string): type is Science => Object.hasOwn(LABS, type);
