import type { ItemId } from "../items";

/** The shape of a machine definition and the helpers machines.ts builds them with. */

export type MachineType =
  | "excavator"
  | "extractor2"
  | "extractor3"
  | "crusher"
  | "rolling_mill"
  | "wire_mill"
  | "foundry"
  | "mixer"
  | "concrete_plant"
  | "press"
  | "chip_fab"
  | import("../../petro/types").PetroType
  | import("../../physics/energy").Plant
  | import("../../gravity/catalog").Gravity
  | import("../../physics/catalog").Science
  | "extractor"
  | "generator"
  | "pole"
  | "smelter"
  | import("../../storage/types").Store
  | "support"
  | "splitter"
  | "merger"
  | "assembler"
  | "pump"
  | "pump2"
  | "pump3"
  | "pump4"
  | "thermal"
  | "turbine"
  | "pipe_support"
  | "nexus"
  | "smart_splitter"
  | "lift"
  | "solar"
  | "hydro"
  | import("../../grid/catalog").GridType
  | "battery"
  | "drone_port"
  | "power_tower"
  | "train_station"
  | "rail_pillar"
  | "fluid_tank"
  | "gas_collector"
  | "refinery"
  | "reactor"
  | "manufacturer"
  | "floodlight"
  | "radar_tower"
  | "roboport"
  | "logic_sensor"
  | "power_switch"
  | "sign_panel"
  | "beam_receiver";

/**
 * Belt mouths: where items enter (`in`) or leave (`out`), the lip's center in machine space (m, Y up, before yaw; at
 * belt height, 0.9 m) and the way it faces (`yaw`, 0 = +Z, π/2 = +X), as IN_PORT(S) / OUT_PORT(S) in its Blender script.
 */
export interface ItemPort {
  kind: "in" | "out";
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/**
 * Where a water pipe joins a machine (machine space, like an ItemPort): the
 * flange's center and the way it faces, or no `yaw` for a pipe support's ring,
 * which takes pipes from any side. Separate from the item ports: belts and pipes never mix.
 */
export interface PipePort {
  x: number;
  y: number;
  z: number;
  yaw?: number;
}

export const HALF_PI = Math.PI / 2;

export interface MachineDef {
  type: MachineType;
  /** Inventory item consumed when placed (and returned when dismantled). */
  item: ItemId;
  name: string;
  /** Footprint radius (m) for placement overlap and collision. */
  radius: number;
  height: number;
  /** Power drawn while working (kW); generators produce instead. */
  drawKW: number;
  outputKW: number;
  /**
   * Internal storage: ore (extractors), fuel items (generators, turbines), input and output each (smelters), all
   * items (storage), litres of water ready to send (pumps), MJ of energy (batteries); assemblers hold this much of each
   * ingredient and of what they make.
   */
  capacity: number;
  /** Fluid it holds (L): a turbine's boiler, a reactor's cooling water, a refinery's fluid, a tank. */
  tank: number;
  /**
   * Ore per second while powered (extractors), fluid (L/s) pumped (pumps, gas collectors), water boiled at full load
   * (turbines, reactors).
   */
  rate: number;
  /** Power per unit of fuel energy: 2 burns half the fuel a generator would for the same kW (steam turbines). */
  fuelEfficiency: number;
  /** Must sit centered on a free ore deposit. */
  onDeposit: boolean;
  /** Floats on a lake or the sea (pumps), level at the water's surface. */
  onWater: boolean;
  /** Stands only in toxic air (gas collectors). */
  onToxic: boolean;
  /** Pipes (water or gas) that can end on it (0 = takes no pipe), and where they join. */
  pipeLinks: number;
  pipePort: PipePort | null;
  /** Cables that can end on it (0 = needs no power). */
  maxLinks: number;
  /** Item mouths for conveyor belts. */
  ports: ItemPort[];
  /** Several pipe flanges, each its own circuit unless they share a lane (fluids/ports.ts); `pipePort` is the first. */
  fluidPorts?: import("../../fluids/ports").FluidPort[];
  /** Fluid passing inside the piece, one way: valves, pressure pumps, distributors. */
  links?: import("../../fluids/ports").FluidLink[];
  /** How far above itself it pushes its fluid (m); left out: as far as the pipes go (pumps, the first tanks). */
  head?: number;
  /** Stands only on an oil field: on land, or floating over one under the sea. */
  onOil?: "land" | "sea";
}

/** Splitter and merger mouths: the lip of each side of a 2.4 m box (back -Z, front +Z, ±X). */
export const SIDES = {
  back: { x: 0, y: 0.9, z: -1.2, yaw: Math.PI },
  front: { x: 0, y: 0.9, z: 1.2, yaw: 0 },
  px: { x: 1.2, y: 0.9, z: 0, yaw: HALF_PI },
  nx: { x: -1.2, y: 0.9, z: 0, yaw: -HALF_PI },
};

type Required = Pick<MachineDef, "type" | "item" | "name" | "radius" | "height">;
/** A machine that needs no power, holds nothing and takes no belt unless `d` says otherwise. */
export const machine = (d: Required & Partial<MachineDef>): MachineDef => ({
  ...{ drawKW: 0, outputKW: 0, capacity: 0, tank: 0, rate: 0, fuelEfficiency: 1 },
  ...{ onDeposit: false, onWater: false, onToxic: false },
  ...{ maxLinks: 0, ports: [], pipeLinks: 0, pipePort: null },
  ...d,
});

/** Splitters and mergers: belt pieces that need no power, holding one item, served in turn (server/belts/routers.ts). */
export const router = (type: "splitter" | "merger" | "smart_splitter", name: string, ports: ItemPort[]): MachineDef =>
  machine({ type, item: type, name, radius: 1.35, height: 1.9, capacity: 1, ports });
