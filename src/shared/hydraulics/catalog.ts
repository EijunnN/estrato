import { machine } from "../data/catalog/machineDef";
import type { ItemBody } from "../data/items";
import type { Recipe } from "../data/recipes";

export const INDUSTRIAL_ITEMS = {
  pump2: {
    name: "Bomba industrial Mk.2",
    short: "Bomba II",
    description: "Dos motores horizontales. Bombea 480 L/min por dos salidas y consume 160 kW.",
    kind: "machine",
    stackSize: 5,
    color: "#ff8229",
  },
  pump3: {
    name: "Estación de bombeo Mk.3",
    short: "Bomba III",
    description: "Cuatro torres de captación. 960 L/min por cuatro salidas con 280 kW.",
    kind: "machine",
    stackSize: 5,
    color: "#488fff",
  },
  pump4: {
    name: "Complejo hidráulico Mk.4",
    short: "Bomba IV",
    description: "Captación oceánica anular. 2.400 L/min por seis salidas con 600 kW.",
    kind: "machine",
    stackSize: 5,
    color: "#53ffec",
  },
  thermal: {
    name: "Central termoeléctrica",
    short: "Termoeléctrica",
    description:
      "Dos alternadores de vapor. Genera 1,8 MW con carbón y 150 L/min de agua. Admite dos cintas y dos tuberías.",
    kind: "machine",
    stackSize: 5,
    color: "#f16542",
  },
  pipe2: {
    name: "Tubería reforzada Mk.2",
    short: "Tubo II",
    description:
      "600 L/min. Apunta a un tramo inferior y haz clic para mejorarlo. Cada soporte nuevo requiere una tubería básica.",
    kind: "part",
    stackSize: 200,
    color: "#76abff",
  },
  pipe4: {
    name: "Tubería superconductora Mk.4",
    short: "Tubo IV",
    kind: "part",
    stackSize: 200,
    color: "#44f6ff",
    description:
      "2.400 L/min. Una línea admite toda la producción de una bomba Mk.4 sin núcleos. Haz clic para mejorar un tramo. Cada soporte nuevo requiere una tubería básica.",
  },
  pipe3: {
    name: "Tubería blindada Mk.3",
    short: "Tubo III",
    description:
      "1.200 L/min. Haz clic sobre un tramo inferior para mejorarlo. Cada soporte nuevo requiere una tubería básica.",
    kind: "part",
    stackSize: 200,
    color: "#ffa142",
  },
} satisfies Record<string, ItemBody>;

function pump(
  type: "pump2" | "pump3" | "pump4",
  radius: number,
  height: number,
  rate: number,
  drawKW: number,
  pipeLinks: number,
  z: number,
) {
  return machine({
    type,
    item: type,
    name: INDUSTRIAL_ITEMS[type].name,
    radius,
    height,
    rate,
    drawKW,
    onWater: true,
    maxLinks: 2,
    capacity: rate * 15,
    pipeLinks,
    pipePort: { x: 0, y: 1.2, z, yaw: 0 },
  });
}
export const INDUSTRIAL = {
  pump2: pump("pump2", 5.2, 3.7, 8, 160, 2, 3.24),
  pump3: pump("pump3", 8, 6.8, 16, 280, 4, 5.24),
  pump4: pump("pump4", 10.6, 6.3, 40, 600, 6, 10.18),
  thermal: machine({
    type: "thermal",
    item: "thermal",
    name: INDUSTRIAL_ITEMS.thermal.name,
    radius: 10.7,
    height: 24,
    outputKW: 1800,
    capacity: 400,
    tank: 90,
    rate: 2.5,
    fuelEfficiency: 2.5,
    maxLinks: 6,
    pipeLinks: 2,
    pipePort: { x: 5.4, y: 1.2, z: 7.28, yaw: 0 },
    ports: [-7, -5.3].map((x) => ({ kind: "in" as const, x, y: 0.9, z: 7.1, yaw: 0 })),
  }),
};
export const HYDRAULIC_RECIPES: Recipe[] = [
  {
    id: "pump2",
    output: "pump2",
    tech: "steam",
    category: "power",
    count: 1,
    seconds: 9,
    inputs: { steel_beam: 18, circuit: 8, copper_ingot: 24 },
  },
  {
    id: "pump3",
    output: "pump3",
    tech: "nuclear",
    category: "power",
    count: 1,
    seconds: 14,
    inputs: { steel_beam: 32, titanium_ingot: 28, circuit: 16, power_cell: 8 },
  },
  {
    id: "pump4",
    output: "pump4",
    tech: "energy",
    category: "power",
    count: 1,
    seconds: 24,
    inputs: { heavy_frame: 18, superconductor: 12, quantum_cpu: 6, titanium_ingot: 45 },
  },
  {
    id: "thermal",
    output: "thermal",
    tech: "steam",
    category: "power",
    count: 1,
    seconds: 16,
    inputs: { steel_beam: 48, copper_ingot: 40, circuit: 24, pipe: 20 },
  },
  {
    id: "pipe2",
    output: "pipe2",
    tech: "steam",
    category: "logistics",
    count: 4,
    seconds: 3,
    inputs: { steel_beam: 2, copper_ingot: 4 },
  },
  {
    id: "pipe4",
    output: "pipe4",
    tech: "energy",
    category: "logistics",
    count: 6,
    seconds: 6,
    inputs: { titanium_ingot: 6, polymer: 4, superconductor: 2, circuit: 1 },
  },
  {
    id: "pipe3",
    output: "pipe3",
    tech: "nuclear",
    category: "logistics",
    count: 6,
    seconds: 4,
    inputs: { titanium_ingot: 3, polymer: 2, circuit: 2 },
  },
];
