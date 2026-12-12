import type { DroneState } from "../../shared/drones/flight";
import type { RoomGate } from "../access/RoomGate";
import type { BeltSim } from "../belts/BeltSim";
import type { BlueprintSystem } from "../blueprints/BlueprintSystem";
import type { CampaignSystem } from "../campaign/CampaignSystem";
import type { MachineSim } from "../machines/MachineSim";
import type { OverclockSystem } from "../overclock/OverclockSystem";
import type { PipeSim } from "../pipes/PipeSim";
import type { BranchLedger } from "../state/BranchLedger";
import type { DepositLedger } from "../state/DepositLedger";
import type { Inventories } from "../state/Inventories";
import type { PlayerSpawns } from "../state/PlayerSpawns";
import type { TreeLedger } from "../state/TreeLedger";
import type { StructureSystem } from "../structures/StructureSystem";
import type { GearSystem } from "../survival/GearSystem";
import type { TechSystem } from "../tech/TechSystem";
import type { Railway } from "../trains/Railway";
import type { DayClock } from "../world/DayClock";
/** The parts of a room that hold saved state. */
export interface RoomParts {
  blueprints: BlueprintSystem;
  deposits: DepositLedger;
  branches: BranchLedger;
  trees: TreeLedger;
  machines: MachineSim;
  belts: BeltSim;
  pipes: PipeSim;
  inventories: Inventories;
  gear: GearSystem;
  spawns: PlayerSpawns;
  tech: TechSystem;
  campaign: Pick<CampaignSystem, "save" | "load">;
  cores: Pick<OverclockSystem, "save" | "load">;
  structures: StructureSystem;
  day: DayClock;
  drones: { list(): DroneState[]; load(list: unknown[]): void };
  railway: Pick<Railway, "save" | "load">;
  gate: Pick<RoomGate, "save" | "load">;
}
