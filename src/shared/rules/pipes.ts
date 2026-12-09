import { WORLD } from "../data/constants";
import { MACHINES } from "../data/machines";
import type { Inventory, MachineState, PipeState } from "../net/protocol";
import { type FluidKind, fluidOf, MIX_REASON } from "../refining/fluids";
import { NO_SQUARE_ROUTE, type RouteStyle, routePath, squareFacing, supportSpot } from "../routing/route";
import { type BeltPath, type Heightfield, type PortEnd, portWorld } from "./beltCurve";
import { machineGroundY } from "./placement";

/** Pipes: laid by hand between machines that take them; whatever they join shares one fluid (water or gas). */
export const PIPE = {
  /** Meters covered by one pipe item. */
  METERS_PER_ITEM: 2,
  /** Longest and shortest span between the two ends (m, horizontal). */
  MAX_SPAN: 32,
  MIN_SPAN: 1.5,
  /** Steepest rise allowed (m per horizontal m): pipes climb from a lake's shore that belts could not. */
  MAX_SLOPE: 1.2,
};

type End = Pick<MachineState, "id" | "type" | "x" | "z" | "rot" | "y"> &
  Partial<Pick<MachineState, "recipe" | "fluid">>;

export type PipeCheck =
  | { ok: true; path: BeltPath; cost: number }
  | { ok: false; reason: string; path: BeltPath | null; cost: number };

export const pipeCost = (meters: number) => Math.max(1, Math.ceil(meters / PIPE.METERS_PER_ITEM));

/** What pipes rest over: the ground, or the water's surface where it is under water. */
export const overWater = (world: Heightfield): Heightfield => ({
  height: (x, z) => Math.max(world.height(x, z), WORLD.SEA_LEVEL),
});

/** Pipes ending on machine `id`. */
export function pipeLinksOf(id: number, pipes: Iterable<PipeState>): number {
  let n = 0;
  for (const p of pipes) if (p.a === id || p.b === id) n++;
  return n;
}

/**
 * Where a pipe joins `m` in the world (null if it takes none): its flange, facing
 * the way it was modeled, or a support's ring, facing whatever is at `toward`.
 */
export function pipeEnd(m: End, world: Heightfield, toward: { x: number; z: number }): PortEnd | null {
  const port = MACHINES[m.type].pipePort;
  if (!port) return null;
  const end = portWorld(m, { kind: "out", ...port, yaw: port.yaw ?? 0 }, machineGroundY(m, world));
  if (port.yaw !== undefined) return end;
  const l = Math.hypot(toward.x - end.x, toward.z - end.z) || 1;
  return { ...end, dx: (toward.x - end.x) / l, dz: (toward.z - end.z) / l };
}

/** Both ends of a pipe from `a` to `b`; for a 90° one (`style` "straight"), a support's ring squares up with the run. */
function pipeEnds(a: End, b: End, world: Heightfield, style?: RouteStyle): [PortEnd, PortEnd] | null {
  const A = pipeEnd(a, world, b);
  const B = pipeEnd(b, world, a);
  if (!A || !B || style !== "straight") return A && B ? [A, B] : null;
  const [fa, fb] = [a, b].map((m) => MACHINES[m.type].pipePort?.yaw === undefined);
  const sa = fa ? squareFacing(A, B, !!fb) : A;
  return [sa, fb ? squareFacing(B, sa, false) : B];
}

/** The pipe between two machines, as client and server both draw and measure it (null if one takes no pipe). */
export function pipePath(a: End, b: End, world: Heightfield, style?: RouteStyle): BeltPath | null {
  const ends = pipeEnds(a, b, world, style);
  return ends ? routePath(ends[0], ends[1], overWater(world), style) : null;
}

/** Where a pipe support aimed at (x, z) goes on from `from` (a 90° one lands square with its flange's axes). */
export function pipeSupportSpot(from: End, world: Heightfield, x: number, z: number, style?: RouteStyle) {
  const end = pipeEnd(from, world, { x, z });
  if (!end || style !== "straight") return { x, z };
  const free = MACHINES[from.type].pipePort?.yaw === undefined;
  const spot = supportSpot(free ? squareFacing(end, { ...end, x, z }, true) : end, x, z, style);
  return { x: spot.x, z: spot.z };
}

/** A loose pipe from `a` to a point (a support about to be placed there). */
export function pipeTo(a: End, world: Heightfield, x: number, z: number, style?: RouteStyle): BeltPath | null {
  const support = { id: -1, type: "pipe_support" as const, x, z, rot: 0 };
  return pipePath(a, support, world, style) ?? pipePath(a, support, world);
}

/**
 * Can a pipe join `a` and `b` with what is in `inv` (keeping `extra` pipe items
 * for something else, like a support)? Both must take pipes and have a free
 * link, a flange must face the span, and the pipe must not be too short, long
 * or steep, nor join a water network to a gas one (`fluid`: what each machine's network carries now, fluidLookup in
 * refining/fluidNet.ts; left out, only the two machines' own fluids count). Same rules on client and server.
 */
export function checkPipe(
  world: Heightfield,
  a: End,
  b: End,
  pipes: Iterable<PipeState>,
  inv: Inventory,
  extra = 0,
  fluid?: (id: number) => FluidKind | null,
  style?: RouteStyle,
): PipeCheck {
  let path: BeltPath | null = null;
  let cost = 0;
  const fail = (reason: string): PipeCheck => ({ ok: false, reason, path, cost });
  if (a.id === b.id) return fail("Elige otra máquina");
  const dry = [a, b].find((m) => !MACHINES[m.type].pipePort);
  if (dry) return fail(`${MACHINES[dry.type].name}: no lleva tubería`);
  const [A, B] = pipeEnds(a, b, world, style) as [PortEnd, PortEnd];
  const span = Math.hypot(B.x - A.x, B.z - A.z);
  const square = style === "straight" ? pipePath(a, b, world, style) : null;
  if (span <= PIPE.MAX_SPAN * 2) {
    path = square ?? pipePath(a, b, world);
    cost = path ? pipeCost(path.length) : 0;
  }
  const list = [...pipes];
  if (list.some((p) => (p.a === a.id && p.b === b.id) || (p.a === b.id && p.b === a.id)))
    return fail("Ya están conectados");
  const fa = fluid?.(a.id) ?? fluidOf(a);
  const fb = fluid?.(b.id) ?? fluidOf(b);
  if (fa && fb && fa !== fb) return fail(MIX_REASON);
  for (const m of [a, b]) {
    const max = MACHINES[m.type].pipeLinks;
    if (pipeLinksOf(m.id, list) >= max)
      return fail(`${MACHINES[m.type].name}: ya tiene ${max} tubería${max === 1 ? "" : "s"} (máx.)`);
  }
  if (span < PIPE.MIN_SPAN) return fail("Demasiado cerca");
  if (span > PIPE.MAX_SPAN) return fail(`Demasiado lejos: ${span.toFixed(0)} m (máx. ${PIPE.MAX_SPAN} m)`);
  const ux = (B.x - A.x) / span;
  const uz = (B.z - A.z) / span;
  if (style === "straight") {
    if (!square) return fail(NO_SQUARE_ROUTE);
  } else if (A.dx * ux + A.dz * uz < -0.1) return fail(`La brida de ${MACHINES[a.type].name} mira hacia otro lado`);
  else if (-(B.dx * ux + B.dz * uz) < -0.1) return fail(`La brida de ${MACHINES[b.type].name} mira hacia otro lado`);
  if (!path || path.slope > PIPE.MAX_SLOPE) return fail("Demasiado empinada: busca otro camino");
  const have = inv.pipe ?? 0;
  if (have < cost + extra) return fail(`Necesitas ${cost + extra} tuberías (tienes ${have})`);
  return { ok: true, path, cost };
}
