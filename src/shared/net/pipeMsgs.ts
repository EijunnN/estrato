/**
 * A water pipe a player laid between machines `a` and `b` (pumps, pipe supports,
 * turbines; together they form a water network), `length` meters along its curve,
 * `cost` pipe items spent (returned when it is removed), and `flow`: the water
 * running through it now (L/s), for the client to light it.
 */
export interface PipeState {
  id: number;
  a: number;
  b: number;
  length: number;
  cost: number;
  flow: number;
}

export type PipeClientMsg =
  /** Lay a pipe between two machines that take pipes. */
  | { t: "pipe"; a: number; b: number }
  /** Place a pipe support at (x, z) and lay a pipe to it from machine `from`. */
  | { t: "pipeSupport"; from: number; x: number; z: number }
  | { t: "unpipe"; pipe: number };

export type PipeServerMsg =
  | { t: "pipes"; list: PipeState[] }
  | { t: "unpipe"; ids: number[] }
  /** `end`: where the next pipe of a chain starts (a support just placed, or the far machine). */
  | { t: "piped"; ok: boolean; reason?: string; end?: number };
