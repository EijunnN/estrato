import type * as THREE from "three";
import { type BeltTier, machinePorts, portKindOf } from "../../shared/data/ports";
import { floorTop, type StructureState } from "../../shared/data/structures";
import type { BeltState, ClientMsg, Inventory, MachineState } from "../../shared/net/protocol";
import type { Obstructed } from "../../shared/routing/beltCollision";
import { type RouteStyle, supportSpot } from "../../shared/routing/route";
import type { Heightfield, PortEnd } from "../../shared/rules/beltCurve";
import { type BeltCheck, checkBelt, portEnd, portTaken } from "../../shared/rules/belts";
import { checkPlacement } from "../../shared/rules/placement";
import { pickSupportSpot, supportY } from "../../shared/stacking/stacks";
import type { WorldGen } from "../../shared/world/worldgen";

/** Whether a port takes items in or gives them out (a reversed lift's are swapped). */
export const portKind = (r: PortRef) => portKindOf(r.machine, r.port) ?? "out";

/** One port of a placed machine. */
export interface PortRef {
  machine: MachineState;
  port: number;
}

/** A new support: where, its turn, the height it stands at, its rise and the support it is stacked on (if any). */
export interface SupportTarget {
  kind: "support";
  x: number;
  z: number;
  rot: number;
  y: number;
  rise: number;
  on?: number;
  check: BeltCheck;
}

/** What the crosshair would lay a belt to: a port of another machine, or a new support (raised or stacked). */
export type BeltTarget = { kind: "port"; to: PortRef; check: BeltCheck } | SupportTarget;

/** The port of `m` nearest the ray (only ports of `kind`, if given); null if it has none. */
export function nearestPort(
  m: MachineState,
  o: THREE.Vector3,
  d: THREE.Vector3,
  world: Heightfield,
  kind?: "in" | "out",
): number | null {
  let best: number | null = null;
  let bestD = Number.POSITIVE_INFINITY;
  machinePorts(m).forEach((p, i) => {
    const e = portEnd(m, i, world);
    if (!e || (kind && p.kind !== kind)) return;
    const t = Math.max(0, (e.x - o.x) * d.x + (e.y - o.y) * d.y + (e.z - o.z) * d.z);
    const miss = Math.hypot(o.x + d.x * t - e.x, o.y + d.y * t - e.y, o.z + d.z * t - e.z);
    if (miss < bestD) {
      bestD = miss;
      best = i;
    }
  });
  return best;
}

/** Free ports (of `kind`, if given) of machines within `range` of (x, z), with where they are. */
export function freePorts(
  machines: Iterable<MachineState>,
  belts: BeltState[],
  world: Heightfield,
  x: number,
  z: number,
  range: number,
  kind?: "in" | "out",
): Array<PortEnd & { kind: "in" | "out" }> {
  const out: Array<PortEnd & { kind: "in" | "out" }> = [];
  for (const m of machines) {
    if (Math.hypot(m.x - x, m.z - z) > range) continue;
    machinePorts(m).forEach((p, i) => {
      const e = portEnd(m, i, world);
      if (e && (!kind || p.kind === kind) && !portTaken(belts, m.id, i)) out.push({ ...e, kind: p.kind });
    });
  }
  return out;
}

/**
 * A support at (x, z) turned toward the span from `from`, raised `rise` (or stacked on `on`'s column), checked as a
 * build and as a belt (one more belt for it), as the server will (server/belts/BeltSystem.ts).
 */
export function supportTarget(
  world: WorldGen,
  from: PortRef,
  aimX: number,
  aimZ: number,
  at: {
    blocked?: Obstructed;
    belts: BeltState[];
    inv: Inventory;
    player: { x: number; y: number; z: number };
    machines: MachineState[];
    /** Foundations a support may stand on. */
    floors: readonly StructureState[];
    /** Trees already felled (their spot is free), as the server sees them. */
    felled: (tree: number) => boolean;
    tier: BeltTier;
    /** "straight": the support lands square with the mouth (routing/route.ts supportSpot), as the server puts it. */
    style?: RouteStyle;
    rise: number;
    on: MachineState | null;
  },
): SupportTarget {
  const { belts, inv, player, machines, felled, floors, tier, style } = at;
  const start = portEnd(from.machine, from.port, world);
  const free = start ? supportSpot(start, aimX, aimZ, style) : { x: aimX, z: aimZ, rot: 0 };
  const floorY = (x: number, z: number, l: number) => floorTop(floors, x, z, l);
  const lift = { rise: at.rise, on: at.on?.id };
  const spot = pickSupportSpot("support", free, lift, at.on ?? undefined, machines, world, floorY);
  if (typeof spot === "string") {
    const y = world.height(free.x, free.z);
    return { kind: "support", ...free, y, rise: 0, check: { ok: false, reason: spot, path: null, cost: 0 } };
  }
  const { x, z, rot, rise, level } = spot;
  const y = supportY(world, x, z, rise, floorY(x, z, level ?? player.y));
  const base = { type: "support" as const, x, z, from: level === undefined ? player : { ...player, y: level } };
  const place = checkPlacement(world, { ...base, machines, felled, structures: floors, rise });
  const probe = { id: -1, type: "support" as const, x, z, rot, y };
  const check = checkBelt(world, from.machine, from.port, probe, 0, belts, inv, 1, tier, style, at.blocked);
  const t = { kind: "support" as const, x, z, rot, y: y ?? world.height(x, z), rise, on: at.on?.id };
  if (place.ok || !check.ok) return { ...t, check };
  return { ...t, check: { ok: false, reason: place.reason, path: check.path, cost: check.cost } };
}

/** A belt from `from` to the input port `to`. */
export function portTarget(
  world: Heightfield,
  from: PortRef,
  to: PortRef,
  belts: BeltState[],
  inv: Inventory,
  tier: BeltTier = 1,
  style?: RouteStyle,
  blocked?: Obstructed,
): BeltTarget {
  const check = checkBelt(world, from.machine, from.port, to.machine, to.port, belts, inv, 0, tier, style, blocked);
  return { kind: "port", to, check };
}

/** The message that lays a belt of `tier` and `style` to `target` (and its support). */
export function layMsg(from: PortRef, target: BeltTarget, tier: BeltTier, style?: RouteStyle): ClientMsg {
  const src = { from: from.machine.id, fromPort: from.port };
  if (target.kind === "support") {
    const { x, z, rise, on } = target;
    return { t: "beltSupport", ...src, x, z, tier, style, ...(on !== undefined ? { on } : rise > 0 ? { rise } : {}) };
  }
  return { t: "belt", a: src.from, aPort: src.fromPort, b: target.to.machine.id, bPort: target.to.port, tier, style };
}

/** The port (of `kind`) of a machine within `reach` whose mouth the ray passes closest to, within 0.9 m. */
export function aimPort(
  machines: Iterable<MachineState>,
  world: Heightfield,
  o: THREE.Vector3,
  d: THREE.Vector3,
  kind: "in" | "out" | undefined,
  reach: number,
): PortRef | null {
  let best: PortRef | null = null;
  let bestMiss = 0.9;
  for (const m of machines) {
    if (Math.hypot(m.x - o.x, m.z - o.z) > reach + 4) continue;
    machinePorts(m).forEach((p, i) => {
      const e = portEnd(m, i, world);
      if (!e || (kind && p.kind !== kind)) return;
      // A mouth facing away from the eye is hidden behind its own machine (the back of a splitter seen
      // from the front sits on the same line of sight as the front mouth): never pick it.
      const away = Math.hypot(o.x - e.x, o.z - e.z);
      if (away > 0.5 && ((o.x - e.x) * e.dx + (o.z - e.z) * e.dz) / away < -0.25) return;
      const t = (e.x - o.x) * d.x + (e.y - o.y) * d.y + (e.z - o.z) * d.z;
      const miss = Math.hypot(o.x + d.x * t - e.x, o.y + d.y * t - e.y, o.z + d.z * t - e.z);
      if (t > 0 && t < reach && miss < bestMiss) {
        bestMiss = miss;
        best = { machine: m, port: i };
      }
    });
  }
  return best;
}

/** A click on `aimed` stacks a new support on its column instead of joining it: a belt support whose input is taken, or any while a height is set. */
export function stacksOn(aimed: MachineState | null, source: PortRef, belts: BeltState[], rise: number): boolean {
  if (aimed?.type !== "support" || aimed.id === source.machine.id) return false;
  return rise > 0 || portTaken(belts, aimed.id, 0);
}
