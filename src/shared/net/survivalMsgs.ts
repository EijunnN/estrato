import type { GearSlot, ItemId } from "../data/items";

/** What a player wears in each suit slot (more slots later: suit, back…). */
export interface GearState {
  face: ItemId | null;
}

export const emptyGear = (): GearState => ({ face: null });

/** Health and the air around a player, as the server sees them. */
export interface HealthState {
  /** 0..100. */
  hp: number;
  /** In toxic air (over TOXIC.THRESHOLD). */
  toxic: boolean;
  /** Toxic air, but a respirator filters it. */
  filtered: boolean;
}

export type SurvivalClientMsg = { t: "equip"; item: ItemId } | { t: "unequip"; slot: GearSlot };

export type SurvivalServerMsg =
  | { t: "gear"; gear: GearState }
  | ({ t: "health" } & HealthState)
  /** The player died: they are back at the spawn with full health (inventory kept). */
  | { t: "revive"; x: number; y: number; z: number };
