import { HALF_PI, type MachineDef, type MachineType, machine } from "../data/catalog/machineDef";
import type { ItemId } from "../data/items";
import { isBurner } from "../petro/types";

/**
 * The fluid industry's machines (machines.ts spreads them into MACHINES). Pipe flanges and belt mouths match the
 * PIPE_PORT, IN_PORT and OUT_PORT of their Blender scripts.
 */
export const REFINING_MACHINES = {
  // A buffer on the line: 4 pipes join its hub from any side; it takes the fluid of whatever fills it first.
  fluid_tank: machine({
    ...{ type: "fluid_tank", item: "fluid_tank", name: "Tanque de fluido", radius: 2.3, height: 5.4 },
    ...{ tank: 300, pipeLinks: 4, pipePort: { x: 0, y: 1.2, z: 0 } },
  }),
  // Only inside a toxic zone: compresses the stratum gas into its pipe (2 L/s), idling once its buffer is full.
  gas_collector: machine({
    ...{ type: "gas_collector", item: "gas_collector", name: "Colector de gas", radius: 2.6, height: 5.8 },
    ...{ drawKW: 75, capacity: 30, rate: 2, maxLinks: 1, pipeLinks: 1, onToxic: true },
    pipePort: { x: 0, y: 1.2, z: 2.55, yaw: 0 },
  }),
  // One solid in by belt, one fluid by pipe (its small tank), the product out by belt (production/refining.ts).
  refinery: machine({
    ...{ type: "refinery", item: "refinery", name: "Refinería", radius: 3.4, height: 7.4 },
    ...{ drawKW: 150, capacity: 60, tank: 30, maxLinks: 1, pipeLinks: 1 },
    ports: [
      { kind: "in", x: -3.5, y: 0.9, z: 0, yaw: -HALF_PI },
      { kind: "out", x: 3.5, y: 0.9, z: 0, yaw: HALF_PI },
    ],
    pipePort: { x: 0, y: 1.2, z: -3.45, yaw: Math.PI },
  }),
  // Burns fuel rods only, and only while its cooling water lasts (4 L/s at full load): 3 MW.
  reactor: machine({
    ...{ type: "reactor", item: "reactor", name: "Reactor nuclear", radius: 4.2, height: 9.2 },
    ...{ outputKW: 3000, capacity: 100, tank: 60, rate: 4, maxLinks: 4, pipeLinks: 1 },
    // The waste mouth came with v24, after the fuel mouth: belts on port 0 of older saves stay where they were.
    ports: [
      { kind: "in", x: -4.3, y: 0.9, z: 1.2, yaw: -HALF_PI },
      { kind: "out", x: -4.3, y: 0.9, z: -1.2, yaw: -HALF_PI },
    ],
    pipePort: { x: 4.3, y: 1.2, z: 1.2, yaw: HALF_PI },
  }),
} satisfies Partial<Record<MachineType, MachineDef>>;

/** What generators and turbines burn, first to last (the cheapest goes first). */
export const FUELS: ItemId[] = ["branches", "logs", "coal"];
/** The reactor burns nothing else (uranium rods first, then reprocessed plutonium). */
export const REACTOR_FUELS: ItemId[] = ["fuel_rod", "plutonium_rod"];
/** Every rod a reactor burns out leaves one unit of waste in its own buffer; with CAP of them it takes no new rod. */
export const WASTE = { ITEM: "nuclear_waste", CAP: 40 } as const;
/** True when a reactor's waste buffer is full. */
export const wasteFull = (m: { type: MachineType; output: Partial<Record<ItemId, number>> }) =>
  m.type === "reactor" && (m.output[WASTE.ITEM] ?? 0) >= WASTE.CAP;

/** What a power machine burns (the generator's fuels for everything but the reactor). */
export const fuelsFor = (type: MachineType): ItemId[] =>
  isBurner(type)
    ? []
    : type === "thermal"
      ? ["coal"]
      : type === "fusion"
        ? ["fusion_cell"]
        : type === "annihilator"
          ? ["antimatter"]
          : type === "reactor"
            ? REACTOR_FUELS
            : FUELS;
