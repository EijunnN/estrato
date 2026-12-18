import { MACHINES, type MachineType } from "../data/machines";
import { fieldLoad, type GravityFields } from "../gravity/fields";

/** How many Stratic Cores a machine takes, and what each level does (0: none, 1: one core, 2: two). */
export const OVERCLOCK = {
  SLOTS: 2,
  /** Speed of each level: 100 %, 150 %, 200 %. */
  SPEED: [1, 1.5, 2],
  /** Power it draws at each level, times its usual draw. */
  POWER: [1, 1.7, 2.6],
} as const;

export type OverclockLevel = 0 | 1 | 2;

/** Machines that take cores: everything that makes, drills or pumps at a rate. */
export const OVERCLOCKABLE: ReadonlySet<MachineType> = new Set<MachineType>([
  "extractor",
  "smelter",
  "assembler",
  "refinery",
  "manufacturer",
  "pump",
  "pump2",
  "pump3",
  "pump4",
  "gas_collector",
]);

interface Clocked {
  type: MachineType;
  overclock?: number;
}

/** The cores in a machine (0 for anything that takes none, or a bad value from an old save). */
export const levelOf = (m: Clocked): OverclockLevel =>
  OVERCLOCKABLE.has(m.type) && (m.overclock === 1 || m.overclock === 2) ? m.overclock : 0;
/** How fast it runs, times normal. */
export const speedMult = (m: Clocked): number => OVERCLOCK.SPEED[levelOf(m)];
/** How much power it draws, times normal. */
export const powerMult = (m: Clocked): number => OVERCLOCK.POWER[levelOf(m)];
/** What it draws while working (kW), cores included. */
export const drawOf = (m: Clocked & GravityFields): number => MACHINES[m.type].drawKW * powerMult(m) * fieldLoad(m);
/** "150 %" and the like (null at normal speed). */
export const overclockTag = (m: Clocked): string | null => (levelOf(m) ? `${Math.round(speedMult(m) * 100)} %` : null);
