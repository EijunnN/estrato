import type { CampaignState } from "../campaign/phases";
import type { ItemId } from "../data/items";

/** The co-op campaign on the wire (shared/campaign/phases.ts; the server's CampaignSystem owns it). */

export type FirstJob = { id: number; name: string; item: "ferrite_ingot" | "copper_ingot" };
export type CampaignClientMsg =
  | { t: "first_job" }
  /** Hand the phase cargo what the player carries at a nexus: only `item`, or every material when left out. */
  | { t: "phase_deliver"; nexusId: number; item?: ItemId }
  /** Seal the phase and launch it to orbit from a nexus (refused until the phase is ready). */
  | { t: "phase_begin"; nexusId: number }
  | { t: "phase_launch"; nexusId: number }
  /** The player ran a scanner pulse (V): counts for the reconnaissance objective. */
  | { t: "scanned" };

export type CampaignServerMsg =
  | { t: "firstCrew"; jobs: FirstJob[] }
  /** The room's campaign changed (an objective met, cargo delivered, a phase launched). */
  | { t: "campaign"; campaign: CampaignState }
  /** A phase went up from nexus `nexusId` (`by`: who launched it); `phase` is the one launched. */
  | { t: "phaseLaunched"; phase: number; nexusId: number; by: string }
  /** A transmission from Orbital Control (the HUD band shows it for a few seconds). */
  | { t: "comms"; text: string };

export const CAMPAIGN_KINDS = ["phase_begin", "phase_deliver", "phase_launch", "scanned", "first_job"] as const;
