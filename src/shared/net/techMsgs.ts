import type { TechId, TechState } from "../data/tech";

/** Research: pick the room's active technology (deliveries are a "machine" op on a nexus: `contribute`). */
export type TechClientMsg = { t: "research"; tech: TechId };

export type TechServerMsg =
  /** The room's research changed (picked, materials delivered, unlocked). */
  | { t: "tech"; tech: TechState }
  /** A technology was completed: `by` delivered the last material (null: a belt did). */
  | { t: "techUnlocked"; tech: TechId; by: string | null };
