import type { MachineType } from "../data/machines";
import type { BeltTier } from "../data/ports";
import type { StructureType } from "../data/structures";
import type { BeltState, MachineState } from "../net/protocol";
import type { RouteStyle } from "../routing/route";
export const LIMIT = { size: 24, height: 16, entities: 80, plans: 24 };
export const excluded = new Set<MachineType>([
  "oil_pump",
  "oil_derrick",
  "oil_platform",
  "deep_drill",
  "extractor",
  "excavator",
  "extractor2",
  "extractor3",
  "pump",
  "pump2",
  "pump3",
  "pump4",
  "hydro",
  "gas_collector",
  "nexus",
  "train_station",
]);
// Quarter turns. Machines also support intermediate angles (e.g. belt supports).
type Offset = { dx: number; dy: number; dz: number; rot: number };
export type BlueprintMachine = Offset &
  Pick<
    MachineState,
    | "type"
    | "floors"
    | "outlets"
    | "filters"
    | "reversed"
    | "droneMode"
    | "channel"
    | "standby"
    | "logic"
    | "text"
    | "limit"
    | "lock"
    | "alarm"
  > & {
    recipe?: string;
  };
type Link = Pick<BeltState, "from" | "to" | "fromPort" | "toPort"> & { style: RouteStyle };
export interface Blueprint {
  id: string;
  name: string;
  author: string;
  structures: (Offset & { type: StructureType })[];
  machines: BlueprintMachine[];
  belts: (Link & { tier: BeltTier })[];
  pipes: (Link & import("../hydraulics/lines").Slots & { grade?: import("../hydraulics/lines").Grade })[];
  cables: { a: number; b: number }[];
}
export const countPieces = (p: Blueprint) =>
  p.structures.length + p.machines.length + p.belts.length + p.pipes.length + p.cables.length;
