import type { BlockKind } from "../../../../../horizon/deep";

export const EN_YARD: Record<string, { name: string }> = {
  0: { name: "Keel and Service Spine" },
  1: { name: "Arms and Cranes" },
  2: { name: "Cradle and Control" },
};
export const EN_LEG = ["Departure", "Acceleration", "Transit", "Braking", "Approach"];
export const EN_BLOCKS: Record<BlockKind, { name: string }> = {
  deck: { name: "Anchor Deck" },
  anchor: { name: "Gravity Anchor" },
  beacon: { name: "Heading Beacon" },
  depot: { name: "Depot" },
  bay: { name: "Drone Bay" },
  forge: { name: "Core Calibrator" },
};
