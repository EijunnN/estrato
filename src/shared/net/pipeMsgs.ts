import type { Grade, Slots } from "../../shared/hydraulics/lines";
import type { FluidKind } from "../refining/fluids";
import type { RouteStyle } from "../routing/route";
import type { SupportAt } from "../stacking/stacks";

/**
 * A pipe a player laid between machines `a` and `b` (pumps, gas collectors, supports, tanks, turbines, refineries,
 * reactors; together they form one network of one fluid), `length` meters along its curve, `cost` pipe items spent
 * (returned when it is removed), `flow`: the fluid running through it now (L/s), and `fluid`: which one its network
 * carries (null or left out: none yet), for the client to light and tint it.
 */
export interface PipeState extends Slots {
  grade?: Grade;
  id: number;
  a: number;
  b: number;
  length: number;
  cost: number;
  flow: number;
  fluid?: FluidKind | null;
  /** The fluid runs from its `b` end to its `a` end (left out: from `a` to `b`, or it stands still). */
  rev?: boolean;
  /** "straight": square runs with 90° bends; left out: a curve. */
  style?: RouteStyle;
}

export type PipeClientMsg =
  /** Lay a pipe between two machines that take pipes. */
  | ({ t: "pipe"; grade?: Grade; a: number; b: number; style?: RouteStyle } & Slots)
  /** Place a pipe support at (x, z) (raised, or stacked: SupportAt) and lay a pipe to it from machine `from`. */
  | ({ t: "pipeSupport"; aSlot?: number; grade?: Grade; from: number; x: number; z: number } & Omit<SupportAt, "tier">)
  | { t: "upgradePipe"; pipe: number; grade: Grade }
  | { t: "unpipe"; pipe: number };

export type PipeServerMsg =
  | { t: "pipes"; list: PipeState[] }
  | { t: "unpipe"; ids: number[] }
  /** `end`: where the next pipe of a chain starts (a support just placed, or the far machine). */
  | { t: "piped"; ok: boolean; reason?: string; end?: number };
