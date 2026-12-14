import type { Inventory } from "../net/protocol";

export const PARALLEL_SECONDS = 45;
export const MIN_SUPPLY = 0.9;
export type Transport = "rail" | "drone";
export const distance = { rail: 120, drone: 60 };
export interface Contract {
  name: "industry.corridor" | "industry.terminal" | "industry.fusion" | "industry.shipyard" | "industry.beacon";
  phase: number;
  machines: number;
  minutes: number;
  rate: Inventory;
  cargo: Inventory;
  orbit: Inventory;
  rail: number;
  drone: number;
}

export const projects: Contract[] = [
  {
    name: "industry.corridor",
    phase: 3,
    machines: 6,
    minutes: 2,
    rate: { steel_beam: 24, circuit: 12 },
    cargo: { steel_beam: 80, circuit: 40 },
    orbit: {},
    rail: 0,
    drone: 0,
  },
  {
    name: "industry.terminal",
    phase: 4,
    machines: 16,
    minutes: 3,
    rate: { steel_beam: 45, circuit: 30, polymer: 15, heavy_frame: 4 },
    cargo: { heavy_frame: 40, steel_beam: 200, circuit: 120 },
    orbit: {},
    rail: 180,
    drone: 60,
  },
  {
    name: "industry.fusion",
    phase: 6,
    machines: 32,
    minutes: 4,
    rate: { steel_beam: 60, circuit: 40, polymer: 24, quantum_cpu: 6, orbital_module: 3 },
    cargo: { orbital_module: 60, quantum_cpu: 80, superconductor: 100 },
    orbit: {},
    rail: 480,
    drone: 160,
  },
  {
    name: "industry.shipyard",
    phase: 8,
    machines: 48,
    minutes: 5,
    rate: { steel_beam: 90, circuit: 50, polymer: 30, quantum_cpu: 9, orbital_module: 4 },
    cargo: { heavy_frame: 160, orbital_module: 80, quantum_cpu: 120 },
    orbit: { circuit: 180, steel_beam: 180 },
    rail: 900,
    drone: 300,
  },
  {
    name: "industry.beacon",
    phase: 9,
    machines: 64,
    minutes: 10,
    rate: { steel_beam: 120, circuit: 60, polymer: 30, quantum_cpu: 12, orbital_module: 6 },
    cargo: { steel_beam: 1200, circuit: 600, polymer: 300, quantum_cpu: 180, orbital_module: 100 },
    orbit: { heavy_frame: 180, power_cell: 120 },
    rail: 1800,
    drone: 600,
  },
];
export function contract(step: number): Contract {
  const fixed = projects[step];
  if (fixed) return fixed;
  const n = step - projects.length + 1;
  return {
    ...projects[4]!,

    minutes: 5,
    cargo: { heavy_frame: 120 + 40 * n, quantum_cpu: 100 + 20 * n, orbital_module: 50 + 10 * n },
    orbit: { circuit: 180 + 60 * n },
    rail: 900,
    drone: 300,
  };
}
export const unlocked = (step: number, phase: number, completed: boolean, sandbox: boolean) =>
  sandbox || (phase >= contract(step).phase && (step < projects.length || completed));
/** Production lines speed up with each project, with diminishing returns towards +50%. */
export const bonus = (step: number) => (0.5 * step) / (step + 9);
export const capacity = (step: number) => 1 + bonus(step);
