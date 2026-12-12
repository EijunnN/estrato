import type { StructureType } from "../data/structures";
import type { Target } from "./dismantle";
import type { Router } from "./inlineSplit";
export type PrecisionMsg =
  | { t: "mass_dismantle"; targets: Target[] }
  | { t: "structure_swap"; id: number; type: StructureType }
  | { t: "build_inline"; type: Router; beltId: number; at: number };
