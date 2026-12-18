import { STELLAR_MACHINES } from "../gravity/catalog";
import { EN_MACHINES } from "../i18n/catalog/en/world/machines";
import { localize } from "../i18n/localize";
import { LOGIC_MACHINES } from "../logic/catalog";
import { MANUFACTURING_MACHINES } from "../manufacturing/catalog";
import { LABS } from "../physics/catalog";
import { REFINING_MACHINES } from "../refining/machines";
import { ROBOT_MACHINES } from "../robots/catalog";
import { STORES } from "../storage/catalog";
import { UTILITY_MACHINES } from "../utility/catalog";
import { HALF_PI, type MachineDef, type MachineType, machine, router, SIDES } from "./catalog/machineDef";
import { POWER } from "./constants";
import type { ItemId } from "./items";

export type { ItemPort, MachineDef, MachineType, PipePort } from "./catalog/machineDef";

const DEFS: Record<MachineType, MachineDef> = {
  extractor: machine({
    ...{ type: "extractor", item: "extractor", name: "Extractor", radius: 2.93, height: 6.7 },
    ...{ drawKW: 90, capacity: 60, rate: 0.5, onDeposit: true, maxLinks: 1 },
    ports: [{ kind: "out", x: 3.23, y: 0.9, z: -0.48, yaw: HALF_PI }],
  }),
  generator: machine({
    ...{ type: "generator", item: "generator", name: "Generador de combustión", radius: 2.4, height: 5.3 },
    ...{ outputKW: 240, capacity: 200, maxLinks: 4 },
    ports: [{ kind: "in", x: -0.83, y: 0.9, z: 1.57, yaw: 0 }],
  }),
  pole: machine({ type: "pole", item: "pole", name: "Poste eléctrico", radius: 0.65, height: 7.5, maxLinks: 4 }),
  // A 16 m lattice: two of them span up to CABLE.TOWER_SPAN (wiring.ts) instead of the usual MAX_SPAN.
  power_tower: machine({
    ...{ type: "power_tower", item: "power_tower", name: "Torre de alta tensión", radius: 1.5, height: 16 },
    ...{ maxLinks: 6 },
  }),
  smelter: machine({
    ...{ type: "smelter", item: "smelter", name: "Fundidora", radius: 2.48, height: 5.6 },
    ...{ drawKW: 60, capacity: 60, maxLinks: 1 },
    ports: [
      { kind: "in", x: -2.56, y: 0.9, z: 0, yaw: -HALF_PI },
      { kind: "out", x: 2.56, y: 0.9, z: 0, yaw: HALF_PI },
    ],
  }),
  ...STORES,
  storage: machine({
    ...{ type: "storage", item: "storage", name: "Almacén", radius: 2.31, height: 3.65, capacity: 600 },
    ports: [
      { kind: "in", x: -2.39, y: 0.9, z: 0, yaw: -HALF_PI },
      { kind: "out", x: 2.39, y: 0.9, z: 0, yaw: HALF_PI },
    ],
  }),
  // A belt stand: placed while laying belt (it costs one belt), it passes items straight on (holds one).
  support: machine({
    ...{ type: "support", item: "belt", name: "Soporte de cinta", radius: 0.45, height: 1.3, capacity: 1 },
    ports: [
      { kind: "in", x: 0, y: 0.9, z: -0.25, yaw: Math.PI },
      { kind: "out", x: 0, y: 0.9, z: 0.25, yaw: 0 },
    ],
  }),
  splitter: router("splitter", "Divisor", [
    { kind: "in", ...SIDES.back },
    { kind: "out", ...SIDES.front },
    { kind: "out", ...SIDES.px },
    { kind: "out", ...SIDES.nx },
  ]),
  merger: router("merger", "Unificador", [
    { kind: "in", ...SIDES.back },
    { kind: "in", ...SIDES.px },
    { kind: "in", ...SIDES.nx },
    { kind: "out", ...SIDES.front },
  ]),
  // Two ingredient mouths side by side on -X, the part comes out on +X (its screen is on the +Z front).
  assembler: machine({
    ...{ type: "assembler", item: "assembler", name: "Ensamblador", radius: 3.1, height: 5 },
    ...{ drawKW: 120, capacity: 60, maxLinks: 1 },
    ports: [
      { kind: "in", x: -3.2, y: 0.9, z: -1.1, yaw: -HALF_PI },
      { kind: "in", x: -3.2, y: 0.9, z: 1.1, yaw: -HALF_PI },
      { kind: "out", x: 3.2, y: 0.9, z: 0, yaw: HALF_PI },
    ],
  }),
  // Floats on the water; its blue flange sends water out on +Z, toward the shore it faces.
  pump: machine({
    ...{ type: "pump", item: "pump", name: "Bomba de agua", radius: 2.4, height: 3.6, onWater: true },
    ...{ drawKW: 45, capacity: 30, rate: 2, maxLinks: 1, pipeLinks: 1 },
    pipePort: { x: 0, y: 1.2, z: 2.25, yaw: 0 },
  }),
  // Burns fuel like a generator, three times the power and twice the work from each MJ (fuelEfficiency), but only
  // while its boiler has water (1 L/s at full load).
  turbine: machine({
    ...{ type: "turbine", item: "turbine", name: "Turbina de vapor", radius: 3.3, height: 7.2 },
    ...{ outputKW: 720, capacity: 200, tank: 30, rate: 1, fuelEfficiency: 2, maxLinks: 4, pipeLinks: 1 },
    ports: [{ kind: "in", x: -1.6, y: 0.9, z: 3.2, yaw: 0 }],
    pipePort: { x: -3.35, y: 1.2, z: -1.2, yaw: -HALF_PI },
  }),
  // Placed while laying pipe (it costs one pipe); carries up to 4 pipes, to branch a line to several turbines.
  pipe_support: machine({
    ...{ type: "pipe_support", item: "pipe", name: "Soporte de tubería", radius: 0.45, height: 1.5 },
    ...{ pipeLinks: 4, pipePort: { x: 0, y: 1.2, z: 0 } },
  }),
  // A splitter whose three outputs each follow a rule (any item, one item, the overflow, or nothing): routers.ts.
  smart_splitter: router("smart_splitter", "Divisor inteligente", [
    { kind: "in", ...SIDES.back },
    { kind: "out", ...SIDES.front },
    { kind: "out", ...SIDES.px },
    { kind: "out", ...SIDES.nx },
  ]),
  // One floor up (4 m between mouths): items go in at the bottom (-Z) and out at the top (+Z), or the other way
  // round when reversed (portKindOf in ports.ts). Holds two, passing them on like a support.
  lift: machine({
    ...{ type: "lift", item: "lift", name: "Elevador de cinta", radius: 1.1, height: 5.5, capacity: 2 },
    ports: [
      { kind: "in", x: 0, y: 0.9, z: -0.95, yaw: Math.PI },
      { kind: "out", x: 0, y: 4.9, z: 0.95, yaw: 0 },
    ],
  }),
  hydro: machine({
    ...{ type: "hydro", item: "hydro", name: "Central hidroeléctrica", radius: 6.85, height: 7.4 },
    ...{ outputKW: 360, maxLinks: 4, onWater: true },
  }),
  solar: machine({
    ...{ type: "solar", item: "solar", name: "Panel solar", radius: 1.6, height: 2.9 },
    ...{ outputKW: POWER.SOLAR_KW, maxLinks: 2 },
  }),
  // Stores `capacity` MJ: charges from what the network has to spare, discharges when it falls short.
  battery: machine({
    ...{ type: "battery", item: "battery", name: "Batería industrial", radius: 1.25, height: 2.7 },
    ...{ capacity: POWER.BATTERY_MJ, maxLinks: 4 },
  }),
  // A landing pad that sends its drone with what its input takes (send) or puts out what drones bring (receive),
  // on one of 8 channels; it draws power while its drone flies or charges (server/drones/).
  drone_port: machine({
    ...{ type: "drone_port", item: "drone_port", name: "Puerto de drones", radius: 3.3, height: 5.2 },
    ...{ drawKW: 120, capacity: 300, maxLinks: 2 },
    ports: [
      { kind: "in", x: -2.85, y: 0.9, z: 0.6, yaw: -HALF_PI },
      { kind: "out", x: 2.85, y: 0.9, z: 0.6, yaw: HALF_PI },
    ],
  }),
  // A platform on the track (rails join its two rail ports, RAIL_PORTS in shared/trains/railCurve.ts): in load mode it
  // takes items by belt and fills the trains of its line; in unload mode it empties them onto its output belt.
  train_station: machine({
    ...{ type: "train_station", item: "train_station", name: "Estación de tren", radius: 4.2, height: 6.2 },
    ...{ drawKW: 150, capacity: 600, maxLinks: 2 },
    ports: [
      { kind: "in", x: 4.3, y: 0.9, z: -2.2, yaw: HALF_PI },
      { kind: "out", x: 4.3, y: 0.9, z: 2.2, yaw: HALF_PI },
    ],
  }),
  // Placed while laying rail (it costs one rail): carries the track on, over land, foundations or water (a bridge).
  rail_pillar: machine({ type: "rail_pillar", item: "rail", name: "Pilar de vía", radius: 0.65, height: 1.2 }),
  nexus: machine({
    ...{ type: "nexus", item: "nexus", name: "Nexo de investigación", radius: 2.3, height: 4.8 },
    ports: [
      { kind: "in", ...SIDES.nx, x: -2.4 },
      { kind: "in", ...SIDES.px, x: 2.4 },
    ],
  }),
  ...REFINING_MACHINES,
  ...MANUFACTURING_MACHINES,
  ...UTILITY_MACHINES,
  ...LOGIC_MACHINES,
  ...LABS,
  ...STELLAR_MACHINES,
  ...ROBOT_MACHINES,
};
export const MACHINES = localize("machines", DEFS, { en: EN_MACHINES }, ["name"]);

/** Powered machines a player may pause (EN ESPERA): they then ask for no power, make nothing and send no drone. */
export const STANDBY_TYPES: ReadonlySet<MachineType> = new Set<MachineType>([
  ...(Object.keys(LABS) as MachineType[]),
  "extractor",
  "smelter",
  "assembler",
  "pump",
  "drone_port",
  "gas_collector",
  "refinery",
  "manufacturer",
  "floodlight",
  "radar_tower",
  "roboport",
] as const);

/** Machine placed by each machine kit: the one of the same id (belt and pipe supports are placed while laying). */
export const MACHINE_FOR_ITEM: Partial<Record<ItemId, MachineType>> = Object.fromEntries(
  Object.values(MACHINES)
    .filter((d) => d.item === d.type)
    .map((d) => [d.item, d.type]),
);

/** The machine an item places, if any (safe for untrusted strings). */
export const machineFor = (item: unknown): MachineType | undefined =>
  typeof item === "string" && Object.hasOwn(MACHINE_FOR_ITEM, item) ? MACHINE_FOR_ITEM[item as ItemId] : undefined;

/** Max distance from the player to where they build. */
export const BUILD_REACH = 20;
/** Every machine's footing goes this far below its ground point (m): no edge may stand higher above the ground. */
export const SKIRT_DEPTH = 0.8;
/** An extractor snaps to a deposit whose center is within this distance of the aim point. */
export const DEPOSIT_SNAP = 2.5;
