import { STRUCTURE_ITEMS } from "../data/catalog/structures";
import type { ItemId } from "../data/items";
import type { StructureType } from "../data/structures";

export interface StructureDef {
  type: StructureType;
  item: StructureType;
  name: string;
}

export const isStructureType = (x: unknown): x is StructureType =>
  typeof x === "string" && Object.hasOwn(STRUCTURE_ITEMS, x);

const types = Object.keys(STRUCTURE_ITEMS).filter(isStructureType);
export const STRUCTURES = Object.fromEntries(
  types.map((type) => [type, { type, item: type, name: STRUCTURE_ITEMS[type].name.replace(/ 8×[48]$/, "") }]),
) as Record<StructureType, StructureDef>;
export const STRUCTURE_FOR_ITEM: Partial<Record<ItemId, StructureType>> = Object.fromEntries(types.map((t) => [t, t]));
