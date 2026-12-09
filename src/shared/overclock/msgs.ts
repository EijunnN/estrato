/** Picking up a Stratic Core in the world, and putting one into (or taking one out of) a machine. */
export type OverclockClientMsg =
  | { t: "core_pickup"; id: number }
  | { t: "overclock"; id: number; op: "insert" | "remove" };

/** Cores someone collected (they never come back). */
export type OverclockServerMsg = { t: "cores"; taken: number[]; by?: number };
