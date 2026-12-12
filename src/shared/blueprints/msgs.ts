import type { Blueprint } from "./blueprint";
export type BlueprintClientMsg =
  | { t: "bp_save"; bp: Blueprint }
  | { t: "bp_delete"; id: string }
  | { t: "bp_stamp"; id: string; x: number; y: number; z: number; rot: number; fine?: boolean; robots?: boolean };
export type BlueprintServerMsg =
  | { t: "blueprints"; list: Blueprint[] }
  /** `robots`: the stamp became a robot job (its pieces appear as the bots build them). */
  | { t: "bp_result"; ok: boolean; reason?: string; placed?: number; robots?: boolean };
