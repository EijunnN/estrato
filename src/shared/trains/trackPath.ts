import type { MachineState } from "../net/protocol";
import type { Heightfield, Vec3 } from "../rules/beltCurve";
import { legDistance, TRAIN } from "./motion";
import { measure, RAIL, type RailPath, railEnd } from "./railCurve";
import type { RailState } from "./rails";
import type { TrainRoute, TrainState } from "./trainState";

type End = Pick<MachineState, "type" | "x" | "z" | "rot" | "y">;

/** What the track of a trip is made of: stations and pillars, rails, and each rail's curve (from its `a` end). */
export interface TrackLookup {
  world: Heightfield;
  machine(id: number): End | undefined;
  rail(id: number): RailState | undefined;
  path(rail: RailState): RailPath;
}

/** Half a station's track: a stopped train's middle is this far from either of its ports. */
export const HALF = RAIL.STATION_LEN / 2;

/** A station's own straight track, from its port `from` to the opposite one. */
function through(m: End, from: number, world: Heightfield): Vec3[] {
  const a = railEnd(m, from, world);
  const b = railEnd(m, 1 - from, world);
  return [a, b].map(({ x, y, z }) => ({ x, y, z }));
}

/** The track a stopped train stands on: its station's, run toward port `head` (its middle at HALF). */
export function stationTrack(m: End, head: number, world: Heightfield): RailPath {
  return measure(through(m, 1 - head, world));
}

/**
 * The whole track of a trip, from the far end of the station it leaves to the far end of the one it reaches (so both
 * cars always stand on it): the trip's distance `d` is HALF + d along it. Null if a piece of it is gone.
 */
export function routeTrack(route: TrainRoute, look: TrackLookup): RailPath | null {
  const points: Vec3[] = [];
  const add = (list: Vec3[]) => {
    for (const p of list) {
      const last = points.at(-1);
      if (!last || Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z) > 1e-3) points.push({ ...p });
    }
  };
  const from = look.machine(route.from);
  if (!from) return null;
  add(through(from, 1 - route.out, look.world));
  for (const step of route.steps) {
    const rail = look.rail(step.rail);
    if (!rail) return null;
    const pts = look.path(rail).points;
    add(step.rev ? [...pts].reverse() : pts);
    const [id, port] = step.rev ? [rail.a, rail.aPort] : [rail.b, rail.bPort];
    const m = look.machine(id);
    if (!m) return null;
    if (m.type === "train_station") add(through(m, port, look.world));
  }
  return points.length > 1 ? measure(points) : null;
}

/** Where along its track (m) a train's middle is now (on a trip, or stopped at HALF). */
export const trainMid = (t: Pick<TrainState, "leg">) => HALF + (t.leg ? legDistance(t.leg.length, t.leg.t) : 0);

/** Where each car's middle is along the track, from the train's middle: locomotive and wagon. */
export function carOffsets(lead: boolean): { loco: number; wagon: number } {
  const half = TRAIN.SPACING / 2;
  return lead ? { loco: half, wagon: -half } : { loco: -half, wagon: half };
}
