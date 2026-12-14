import type { MachineType } from "../data/machines";
import type { BeltTier } from "../data/ports";
import { t } from "../i18n/t";
import type { MachineState } from "../net/protocol";
import type { RouteStyle } from "../routing/route";
import type { Heightfield } from "../rules/beltCurve";
import { machineGroundY } from "../rules/placement";

/**
 * Stackable supports, for aerial highways: a belt support stands on a belt support and a pipe support on a pipe
 * support, in steps of STEP m up to LEVELS levels (MAX_RISE m over the ground or a foundation). Each keeps its height
 * in `MachineState.y`; belts and pipes between raised supports run through the air (rules/beltCurve.ts).
 */
export const STACK = { STEP: 2, LEVELS: 6, MAX_RISE: 10, GAP: 1.8 } as const;

export type Stackable = "support" | "pipe_support";
export const isStackable = (t: MachineType): t is Stackable => t === "support" || t === "pipe_support";

/** A rise from the network or the wheel: a whole number of steps, 0..MAX_RISE (anything else: 0). */
export function snapRise(rise: unknown): number {
  if (typeof rise !== "number" || !Number.isFinite(rise)) return 0;
  return Math.max(0, Math.min(STACK.MAX_RISE, Math.round(rise / STACK.STEP) * STACK.STEP));
}

/** Two supports of one kind may share a spot when at least GAP apart in height. */
export const stacksWith = (a: MachineType, b: MachineType, dy: number) =>
  a === b && isStackable(a) && Math.abs(dy) >= STACK.GAP;

/**
 * How a new belt or pipe support is laid (beltSupport and pipeSupport messages): the belt's tier and route style,
 * raised `rise` m over its ground or foundation (0..10, steps of 2), or stacked on the column support `on` stands in.
 */
export interface SupportAt {
  tier?: BeltTier;
  style?: RouteStyle;
  rise?: number;
  on?: number;
}

type Standing = Pick<MachineState, "id" | "type" | "x" | "z" | "rot" | "y">;
/** Supports this close (m) share a spot: one column. */
const SAME_SPOT = 0.05;

/** The supports of `s`'s kind on its spot (its column, `s` among them), lowest first. */
export function column<T extends Standing>(s: Standing, machines: Iterable<T>, ground: Heightfield): T[] {
  const out = [...machines].filter((m) => m.type === s.type && Math.hypot(m.x - s.x, m.z - s.z) < SAME_SPOT);
  return out.sort((a, b) => machineGroundY(a, ground) - machineGroundY(b, ground));
}

/** True if a support of the same kind stands on `s` (so `s` cannot be taken away from under it). */
export function carriesAnother(s: Standing, machines: Iterable<Standing>, ground: Heightfield): boolean {
  if (!isStackable(s.type)) return false;
  const y = machineGroundY(s, ground);
  return column(s, machines, ground).some((m) => machineGroundY(m, ground) > y + 0.5);
}

/** Why machine `id` cannot be dismantled because a support is stacked on it (null: nothing on it). */
export function whyCarries(machines: Map<number, Standing>, ground: Heightfield, id: number): string | null {
  const m = machines.get(id);
  return m && carriesAnother(m, machines.values(), ground) ? t("rules.removeStackFirst") : null;
}

/** Why a support with another on it stays where it is. */
export const CARRIES = () => t("rules.removeStackFirst");

/** Where a new support goes: its spot and turn, its rise over its ground or foundation, and the height to pick that floor at. */
export interface SupportSpot {
  x: number;
  z: number;
  rot: number;
  rise: number;
  level?: number;
}

/**
 * A support stacked on the column `s` stands in: same spot and turn, STEP above its top support (`floorY`: the
 * foundation top under a spot, picked at a height, if any). Or why not: the column is LEVELS high already.
 */
export function stackSpot(
  s: Standing,
  machines: Iterable<Standing>,
  ground: Heightfield,
  floorY: (x: number, z: number, level: number) => number | undefined,
): SupportSpot | string {
  const col = column(s, machines, ground);
  const level = machineGroundY(col[0] ?? s, ground) + 0.05;
  const base = floorY(s.x, s.z, level) ?? ground.height(s.x, s.z);
  const rise = machineGroundY(col.at(-1) ?? s, ground) + STACK.STEP - base;
  if (rise > STACK.MAX_RISE + 0.01) return t("rules.maxLevels", { n: STACK.LEVELS, m: STACK.MAX_RISE });
  return { x: s.x, z: s.z, rot: s.rot, rise: snapRise(rise), level };
}

/**
 * Where a new support of `type` goes: on top of the column of `on` (the support `at.on` names) when stacking, else at
 * `free` (where the span ends) raised `at.rise`. Or why not. Shared by the server and the client's hologram.
 */
export function pickSupportSpot(
  type: Stackable,
  free: { x: number; z: number; rot: number },
  at: SupportAt,
  on: Standing | undefined,
  machines: Iterable<Standing>,
  ground: Heightfield,
  floorY: (x: number, z: number, level: number) => number | undefined,
): SupportSpot | string {
  if (at.on === undefined) return { ...free, rise: snapRise(at.rise) };
  if (on?.type !== type) return t(type === "support" ? "rules.stackOnBeltSupport" : "rules.stackOnPipeSupport");
  return stackSpot(on, machines, ground, floorY);
}

/** The height a support at (x, z) raised `rise` stands at (undefined: on the ground, as placement leaves it). */
export function supportY(ground: Heightfield, x: number, z: number, rise: number, floor: number | undefined) {
  return rise > 0 ? (floor ?? ground.height(x, z)) + rise : floor;
}
