import type { FluidKind } from "../fluids/kinds";
import type { Inventory } from "../net/protocol";
import { challenge, type Specialty } from "./continuity";

export const PARALLEL_SECONDS = 45;
export const MIN_SUPPLY = 0.9;
export type Transport = "rail" | "drone" | "road";
export const distance = { rail: 120, drone: 60, road: 80 };
export interface Contract {
  specialty?: Specialty;
  name: `industry.${"corridor" | "terminal" | "petro" | "freight" | "fusion" | "shipyard" | "beacon"}`;
  phase: number;
  machines: number;
  minutes: number;
  rate: Inventory;
  cargo: Inventory;
  orbit: Inventory;
  rail: number;
  drone: number;
  road?: number;
  /** Fluids its wells and plants must make every minute (L/min), measured as they are made. */
  wet?: Partial<Record<FluidKind, number>>;
  /** Power its generators fed by pipe must give all through the minute (kW). */
  burnKW?: number;
  /** By-products handled without anyone's help: no plant may stand with an outlet full for more than CLOG_SECONDS. */
  clean?: boolean;
}
/** How long plants may stand blocked by a full outlet in a minute that still counts. */
export const CLOG_SECONDS = 5;
/** The project that came with the petrochemical industry (v25): saves older than it never had it in their list. */
export const PETRO_STEP = 2;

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
    name: "industry.petro",
    phase: 4,
    machines: 20,
    minutes: 3,
    rate: { polymer: 120, rubber: 60, motor: 30 },
    wet: { crude: 600, fuel: 120 },
    burnKW: 3000,
    clean: true,
    cargo: { packed_fuel: 60, composite: 40, motor: 40 },
    orbit: {},
    rail: 0,
    drone: 0,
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
    name: "industry.freight",
    phase: 7,
    machines: 38,
    minutes: 4,
    rate: { motor: 30, steel_beam: 72, circuit: 48, rubber: 60 },
    cargo: { motor: 100, composite: 80, heavy_frame: 60 },
    orbit: {},
    rail: 1200,
    drone: 180,
    road: 540,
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
/** How many projects the list holds up to `phase`: the step of a colony that has certified them all. */
export const through = (phase: number) => projects.filter((c) => c.phase <= phase).length;
export function contract(step: number, classic = false): Contract {
  const fixed = projects[step];
  if (fixed) return fixed;
  const n = step - projects.length + 1;
  const base = {
    ...projects[projects.length - 1]!,

    minutes: 5,
    cargo: { heavy_frame: 120 + 40 * n, quantum_cpu: 100 + 20 * n, orbital_module: 50 + 10 * n },
    orbit: { circuit: 180 + 60 * n },
    rail: 900,
    drone: 300,
  };
  return classic ? base : challenge(base, n);
}
export const unlocked = (step: number, phase: number, completed: boolean, sandbox: boolean) =>
  sandbox || (phase >= contract(step).phase && (step < projects.length || completed));
/** Production lines speed up with each project, with diminishing returns towards +50%. */
export const bonus = (step: number) => (0.5 * step) / (step + 9);
export const capacity = (step: number) => 1 + bonus(step);

/** What a minute of a petrochemical project made besides its parts: litres by fluid, energy burned, seconds clogged. */
export interface Minute {
  wet?: Partial<Record<FluidKind, number>>;
  burned?: number;
  blocked?: number;
}
/** True if the minute met the contract's fluids, power and by-product handling (contracts without them: always). */
export function minuteMet(c: Contract, m: Minute): boolean {
  for (const [kind, litres] of Object.entries(c.wet ?? {}))
    if ((m.wet?.[kind as FluidKind] ?? 0) < litres - 1e-6) return false;
  if (c.burnKW && (m.burned ?? 0) < c.burnKW * 60 - 1e-6) return false;
  return !c.clean || (m.blocked ?? 0) <= CLOG_SECONDS;
}
