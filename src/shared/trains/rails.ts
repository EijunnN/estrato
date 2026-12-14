import { WORLD } from "../data/constants";
import { MACHINES } from "../data/machines";
import { t } from "../i18n/t";
import type { Inventory, MachineState } from "../net/protocol";
import type { Heightfield, PortEnd } from "../rules/beltCurve";
import { PILLAR_DECK } from "../rules/placement";
import { isRailNode, RAIL, RAILS_PER_PORT, type RailPath, railEnd, railPath } from "./railCurve";

/**
 * A rail a player laid from port `aPort` of station or pillar `a` to port `bPort` of `b`, `length` meters along
 * its curve, `cost` rail items spent (returned when it is taken up).
 */
export interface RailState {
  id: number;
  a: number;
  aPort: number;
  b: number;
  bPort: number;
  length: number;
  cost: number;
}

type End = Pick<MachineState, "id" | "type" | "x" | "z" | "rot" | "y">;

export const railCost = (meters: number) => Math.max(1, Math.ceil(meters / RAIL.METERS_PER_ITEM));

/** The port of `m` that looks most toward (x, z): the one a rail to there leaves from. */
export function facingPort(m: End, x: number, z: number, world: Heightfield): number {
  const score = (p: number) => {
    const e = railEnd(m, p, world);
    return e.dx * (x - e.x) + e.dz * (z - e.z);
  };
  return score(1) > score(0) ? 1 : 0;
}

/** Rails ending on port `port` of machine `id`. */
export const railsAt = (id: number, port: number, rails: Iterable<RailState>) =>
  [...rails].filter((r) => (r.a === id && r.aPort === port) || (r.b === id && r.bPort === port)).length;

/**
 * Turn for a pillar placed at (x, z) at the end of a rail from `from`: the curve leaving `from` arrives the way a
 * circle through both would (its port 1 faces back along the rail, its port 0 carries the line on).
 */
export function pillarTurn(from: PortEnd, x: number, z: number): number {
  const l = Math.hypot(x - from.x, z - from.z) || 1;
  const cx = (x - from.x) / l;
  const cz = (z - from.z) / l;
  const dot = from.dx * cx + from.dz * cz;
  return Math.atan2(2 * dot * cx - from.dx, 2 * dot * cz - from.dz);
}

/** A pillar about to be placed at (x, z) at the end of a rail from `from` (over water it stands PILLAR_DECK m up). */
export function pillarProbe(world: Heightfield, from: End, x: number, z: number, floorY?: number): End {
  const wet = floorY === undefined && world.height(x, z) < WORLD.SEA_LEVEL + 0.2;
  const start = railEnd(from, facingPort(from, x, z, world), world);
  const y = wet ? WORLD.SEA_LEVEL + PILLAR_DECK : floorY;
  return { id: -1, type: "rail_pillar", x, z, rot: pillarTurn(start, x, z), ...(y === undefined ? {} : { y }) };
}

export type RailCheck =
  | { ok: true; path: RailPath; cost: number; aPort: number; bPort: number }
  | { ok: false; reason: string; path: RailPath | null; cost: number };

/**
 * Can a rail join `a` and `b` with what is in `inv` (keeping `extra` rails for a pillar)? Each end uses its port
 * facing the other, which must have room; the rail must be 8–48 m, leave and enter within 60° of the line between its
 * ends, curve no tighter than MIN_RADIUS and climb no more than MAX_SLOPE. Same rules on client and server.
 */
export function checkRail(
  world: Heightfield,
  a: End,
  b: End,
  rails: Iterable<RailState>,
  inv: Inventory,
  extra = 0,
): RailCheck {
  let path: RailPath | null = null;
  let cost = 0;
  const fail = (reason: string): RailCheck => ({ ok: false, reason, path, cost });
  if (a.id === b.id) return fail(t("rules.pickOtherNode"));
  const off = [a, b].find((m) => !isRailNode(m.type));
  if (off) return fail(t("rules.noRail", { name: MACHINES[off.type].name }));
  const aPort = facingPort(a, b.x, b.z, world);
  const bPort = facingPort(b, a.x, a.z, world);
  const A = railEnd(a, aPort, world);
  const B = railEnd(b, bPort, world);
  const span = Math.hypot(B.x - A.x, B.z - A.z);
  if (span <= RAIL.MAX_SPAN * 1.5) {
    path = railPath(A, B, world);
    cost = railCost(path.length);
  }
  const list = [...rails];
  if (list.some((r) => (r.a === a.id && r.b === b.id) || (r.a === b.id && r.b === a.id)))
    return fail(t("rules.alreadyJoined"));
  for (const [m, p] of [
    [a, aPort],
    [b, bPort],
  ] as const) {
    const max = isRailNode(m.type) ? RAILS_PER_PORT[m.type] : 0;
    if (railsAt(m.id, p, list) >= max) return fail(t("rules.railPortTaken", { name: MACHINES[m.type].name }));
  }
  const length = path?.length ?? span;
  if (length < RAIL.MIN_SPAN) return fail(t("rules.railTooShort", { m: length.toFixed(0), min: RAIL.MIN_SPAN }));
  if (!path || length > RAIL.MAX_SPAN)
    return fail(t("rules.railTooLong", { m: length.toFixed(0), max: RAIL.MAX_SPAN }));
  const ux = (B.x - A.x) / span;
  const uz = (B.z - A.z) / span;
  if (A.dx * ux + A.dz * uz < 0.5 || -(B.dx * ux + B.dz * uz) < 0.5) return fail(t("rules.railTurnsTooMuch"));
  if (path.radius < RAIL.MIN_RADIUS) return fail(t("rules.curveTooTight"));
  if (path.slope > RAIL.MAX_SLOPE) return fail(t("rules.railTooSteep", { max: RAIL.MAX_SLOPE * 100 }));
  const have = inv.rail ?? 0;
  if (have < cost + extra) return fail(t("rules.needRails", { need: cost + extra, have }));
  return { ok: true, path, cost, aPort, bPort };
}
