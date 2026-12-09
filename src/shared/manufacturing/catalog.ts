import { HALF_PI, type MachineDef, type MachineType, machine } from "../data/catalog/machineDef";
import type { ItemBody } from "../data/items";
import type { Recipe } from "../data/recipes";

/** Advanced manufacturing: the manufacturer and the tier 3 / 4 parts only it makes (production/manufacturing.ts). */
export const MANUFACTURING_ITEMS = {
  heavy_frame: {
    name: "Bastidor pesado",
    short: "Bastidor",
    description: "Celosía de vigas de acero y titanio forrada de polímero. Esqueleto de los módulos orbitales.",
    kind: "part",
    stackSize: 50,
    color: "#9aa7b4",
  },
  quantum_cpu: {
    name: "Procesador cuántico",
    short: "CPU cuántica",
    description:
      "Núcleo de cálculo encapsulado en polímero y alimentado por su propia celda. Solo lo fabrica el Manufacturador.",
    kind: "part",
    stackSize: 50,
    color: "#b48cff",
  },
  orbital_module: {
    name: "Módulo orbital",
    short: "Mód. orbital",
    description: "Sección presurizada de estación: dos bastidores pesados, vigas y circuitería de a bordo.",
    kind: "part",
    stackSize: 20,
    color: "#e8eef4",
  },
  propulsion_core: {
    name: "Núcleo de propulsión",
    short: "Propulsión",
    description:
      "Motor de fisión compacto: procesadores cuánticos, bastidores y una barra nuclear. Requiere Energía Nuclear.",
    kind: "part",
    stackSize: 10,
    color: "#5ce1ff",
  },
  manufacturer: {
    name: "Manufacturador",
    short: "Manufact.",
    description:
      "Fábrica de 3 entradas y 240 kW: monta bastidores, procesadores cuánticos, módulos orbitales y núcleos de propulsión.",
    kind: "machine",
    stackSize: 5,
    color: "#ff9f43",
  },
} satisfies Record<string, ItemBody>;

export const MANUFACTURING_RECIPES: Recipe[] = [
  {
    ...{ id: "manufacturer", tech: "manufacturing", category: "extraction", output: "manufacturer", count: 1 },
    inputs: { steel_beam: 16, circuit: 12, polymer: 12, titanium_ingot: 8, power_cell: 4 },
    seconds: 9,
  },
];

/** Three belt mouths on its -X side, one out on +X (IN_PORTS / OUT_PORTS of tools/blender/machines/manufacturer.py). */
export const MANUFACTURING_MACHINES = {
  manufacturer: machine({
    ...{ type: "manufacturer", item: "manufacturer", name: "Manufacturador", radius: 3.8, height: 6.4 },
    ...{ drawKW: 240, capacity: 60, maxLinks: 1 },
    ports: [
      { kind: "in", x: -3.9, y: 0.9, z: -1.6, yaw: -HALF_PI },
      { kind: "in", x: -3.9, y: 0.9, z: 0, yaw: -HALF_PI },
      { kind: "in", x: -3.9, y: 0.9, z: 1.6, yaw: -HALF_PI },
      { kind: "out", x: 3.9, y: 0.9, z: 0, yaw: HALF_PI },
    ],
  }),
} satisfies Partial<Record<MachineType, MachineDef>>;
