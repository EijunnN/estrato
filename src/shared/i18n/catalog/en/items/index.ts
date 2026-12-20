import type { ItemId } from "../../../../data/items";
import { EN_MILL_ITEMS } from "../mills";
import { EN_PETRO_ITEMS } from "../petro";
import { EN_BUILD_ITEMS } from "./build";
import { EN_GRAVITY_ITEMS } from "./gravity";
import { EN_INDUSTRY_ITEMS } from "./industry";
import { EN_MACHINE_ITEMS } from "./machines";
import { EN_RAW_ITEMS } from "./raw";
import { EN_SPACE_ITEMS } from "./space";
import type { ItemText } from "./types";

/** The English name, short label and description of every item (a missing id is a compile error). */
export const EN_ITEMS: Record<ItemId, ItemText> = {
  ...EN_RAW_ITEMS,
  ...EN_MACHINE_ITEMS,
  ...EN_INDUSTRY_ITEMS,
  ...EN_BUILD_ITEMS,
  ...EN_SPACE_ITEMS,
  ...EN_GRAVITY_ITEMS,
  ...EN_MILL_ITEMS,
  ...EN_PETRO_ITEMS,
};
