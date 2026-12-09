import type { GearSlot, ItemId } from "../data/items";

/** What a player wears in each suit slot: a respirator on the face, a jetpack on the back, a zipline on the hands. */
export interface GearState {
  face: ItemId | null;
  back: ItemId | null;
  hands: ItemId | null;
}

export const emptyGear = (): GearState => ({ face: null, back: null, hands: null });

/** Health and the air around a player, as the server sees them. */
export interface HealthState {
  /** 0..100. */
  hp: number;
  /** In toxic air (over TOXIC.THRESHOLD). */
  toxic: boolean;
  /** Toxic air or radiation, but a respirator filters it. */
  filtered: boolean;
  /** Near uranium or a working reactor (left out: not). */
  radiation?: boolean;
}

export type SurvivalClientMsg = { t: "equip"; item: ItemId } | { t: "unequip"; slot: GearSlot };

export type SurvivalServerMsg =
  | { t: "gear"; gear: GearState }
  | ({ t: "health" } & HealthState)
  /** The player died: they are back at the spawn with full health (inventory kept). */
  | { t: "revive"; x: number; y: number; z: number }
  /** The room's solar clock (dayCycle.ts), resent now and then so everyone shares the hour. */
  | { t: "day"; time: number };
