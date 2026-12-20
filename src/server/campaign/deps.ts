import type { ContractTech } from "../../shared/campaign/expansions";
import type { CampaignState } from "../../shared/campaign/phases";
import type { MachineState, ServerMsg } from "../../shared/net/protocol";
import type { ServerPlayer } from "../state/players";
import type { CampaignWorld } from "./detect";
export interface CampaignDeps {
  sandbox?(): boolean;
  pending(s: CampaignState): boolean;
  send(p: ServerPlayer, msg: ServerMsg): void;
  broadcast(msg: ServerMsg): void;
  announce?(write: () => ServerMsg): void;
  grantExpansion?(id: ContractTech): void;
  syncInventory(p: ServerPlayer): void;
  nexusNear(p: ServerPlayer, id: unknown): MachineState | null;
  world(flags: readonly string[]): CampaignWorld;
}
