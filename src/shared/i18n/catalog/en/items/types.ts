import type { ItemId } from "../../../../data/items";

/** The player-facing text of one item. */
export interface ItemText {
  name: string;
  short: string;
  description: string;
}

/** Every chunk of the English item table is checked against this; `EN_ITEMS` then needs all ids. */
export type ItemTexts = Partial<Record<ItemId, ItemText>>;
