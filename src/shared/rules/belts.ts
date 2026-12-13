import { MACHINES } from "../data/machines";
import {
  BELT_ITEM,
  BELT_TIERS,
  type BeltTier,
  beltTier,
  machinePorts,
  type PortOwner,
  portKindOf,
} from "../data/ports";
import type { BeltState, Inventory, MachineState } from "../net/protocol";
import { NO_SQUARE_ROUTE, type RouteStyle, routePath } from "../routing/route";
import { type BeltPath, beltPath, type Heightfield, type PortEnd, portWorld } from "./beltCurve";
import { machineGroundY } from "./placement";

/** Conveyor belts: players lay them by hand from an output port to an input port; items ride them on their own. */
export const BELT = {
  /** Meters covered by one belt item. */
  METERS_PER_ITEM: 2,
  /** Longest and shortest span between the two ports (m, horizontal). */
  MAX_SPAN: 28,
  MIN_SPAN: 1.5,
  /** Item speed on a plain belt (m/s; Mk2 doubles it, a conduit runs at four times) and the closest two items ride (m). */
  SPEED: 1.5,
  ITEM_SPACING: 0.75,
  /** Steepest rise allowed (m per horizontal m, about 31°). */
  MAX_SLOPE: 0.6,
};

type End = Pick<MachineState, "id" | "type" | "x" | "z" | "rot" | "y"> & PortOwner;

/** How fast items ride a belt of `tier` (m/s): 1.5 on a plain one, 3 on a Mk2, 6 in a powered conduit. */
export const beltSpeed = (tier: BeltTier = 1) => BELT.SPEED * (tier === 3 ? 4 : tier);

/** How fast belt `b` runs now: a conduit with no powered gravity anchor in range (`slow`) crawls like a plain belt. */
export const flowSpeed = (b: Pick<BeltState, "tier" | "slow">) =>
  b.tier === 3 && b.slow ? BELT.SPEED : beltSpeed(beltTier(b.tier));

/** How each tier reads after a count ("12 cintas Mk2"), and the refusal when `have` of them is not enough. */
export const BELT_WORD: Record<BeltTier, string> = { 1: "cintas", 2: "cintas Mk2", 3: "conductos" };
export const lacks = (tier: BeltTier, need: number, have: number) =>
  `Necesitas ${need} ${BELT_WORD[tier]} (tienes ${have})`;
/** Belt items of every tier in `inv`. */
export const beltStock = (inv: Inventory) => BELT_TIERS.reduce((n, t) => n + (inv[BELT_ITEM[t]] ?? 0), 0);

export type BeltCheck =
  | { ok: true; from: number; fromPort: number; to: number; toPort: number; path: BeltPath; cost: number }
  | { ok: false; reason: string; path: BeltPath | null; cost: number };

export const beltCost = (meters: number) => Math.max(1, Math.ceil(meters / BELT.METERS_PER_ITEM));

/** True if a belt already ends on that port. */
export function portTaken(belts: Iterable<BeltState>, machine: number, port: number): boolean {
  for (const b of belts)
    if ((b.from === machine && b.fromPort === port) || (b.to === machine && b.toPort === port)) return true;
  return false;
}

/** A machine's port in the world (null if it has no such port); the machine stands at machineGroundY. */
export function portEnd(m: End, port: number, world: Heightfield): PortEnd | null {
  const p = machinePorts(m)[port];
  return p ? portWorld(m, p, machineGroundY(m, world)) : null;
}

/**
 * Can a belt join port `aPort` of `a` and port `bPort` of `b` with what is in
 * `inv` (keeping `extra` belt items for something else, like a support)? One
 * must be an output and the other an input (either order: the answer says
 * which is which), each port takes one belt, both mouths must face the span,
 * and the belt must not be too short, long or steep. A Mk2 (`tier` 2) is paid
 * in belt2, a conduit (3) in grav_conduit; the `extra` (a support) is always a plain belt. `style` "straight": square runs with 90° bends
 * (routing/), whichever way the mouths face as long as such a route exists. Same rules on client and server.
 */
export function checkBelt(
  world: Heightfield,
  a: End,
  aPort: number,
  b: End,
  bPort: number,
  belts: Iterable<BeltState>,
  inv: Inventory,
  extra = 0,
  tier: BeltTier = 1,
  style?: RouteStyle,
): BeltCheck {
  let path: BeltPath | null = null;
  let cost = 0;
  const fail = (reason: string): BeltCheck => ({ ok: false, reason, path, cost });
  const pa = machinePorts(a)[aPort];
  const pb = machinePorts(b)[bPort];
  if (!pa || !pb) return fail("Esa máquina no tiene esa boca");
  if (a.id === b.id) return fail("Elige otra máquina");
  const [ka, kb] = [portKindOf(a, aPort), portKindOf(b, bPort)];
  if (ka === kb) return fail(ka === "out" ? "Une una salida con una entrada" : "Une una entrada con una salida");
  const [src, sp, dst, dp] = ka === "out" ? [a, aPort, b, bPort] : [b, bPort, a, aPort];
  const list = [...belts];
  const A = portEnd(src, sp, world) as PortEnd;
  const B = portEnd(dst, dp, world) as PortEnd;
  const span = Math.hypot(B.x - A.x, B.z - A.z);
  const square = style === "straight" ? routePath(A, B, world, style) : null;
  if (span <= BELT.MAX_SPAN * 2) {
    path = square ?? beltPath(A, B, world);
    cost = beltCost(path.length);
  }
  if (portTaken(list, src.id, sp)) return fail(`La salida de ${MACHINES[src.type].name} ya tiene cinta`);
  if (portTaken(list, dst.id, dp)) return fail(`La entrada de ${MACHINES[dst.type].name} ya tiene cinta`);
  if (span < BELT.MIN_SPAN) return fail("Demasiado cerca");
  if (span > BELT.MAX_SPAN) return fail(`Demasiado lejos: ${span.toFixed(0)} m (máx. ${BELT.MAX_SPAN} m)`);
  const ux = (B.x - A.x) / span;
  const uz = (B.z - A.z) / span;
  if (style === "straight") {
    if (!square) return fail(NO_SQUARE_ROUTE);
  } else if (A.dx * ux + A.dz * uz < -0.1) return fail(`La salida de ${MACHINES[src.type].name} mira hacia otro lado`);
  else if (-(B.dx * ux + B.dz * uz) < -0.1)
    return fail(`La entrada de ${MACHINES[dst.type].name} mira hacia otro lado`);
  if (!path || path.slope > BELT.MAX_SLOPE) return fail("Demasiado empinada: busca un terreno más llano");
  const have = inv[BELT_ITEM[tier]] ?? 0;
  const plain = tier === 1 ? cost + extra : extra;
  if (tier !== 1 && have < cost) return fail(lacks(tier, cost, have));
  if ((inv.belt ?? 0) < plain)
    return fail(tier === 1 ? lacks(1, plain, have) : "Necesitas 1 cinta normal para el soporte");
  return { ok: true, from: src.id, fromPort: sp, to: dst.id, toPort: dp, path, cost };
}
