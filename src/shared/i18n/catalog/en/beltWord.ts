import type { BeltTier } from "../../../data/ports";

/** How each belt tier reads after a count ("12 Mk2 belts"). */
export const EN_BELT_WORD: Record<BeltTier, string> = {
  1: "belts",
  2: "Mk2 belts",
  3: "conduits",
  4: "Mk3 belts",
  5: "Mk4 belts",
  6: "Mk5 belts",
};
