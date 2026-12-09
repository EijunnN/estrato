import type { MachineState } from "../../shared/net/protocol";
import { legDistance } from "../../shared/trains/motion";
import { RAIL } from "../../shared/trains/railCurve";
import type { RailState } from "../../shared/trains/rails";
import { HALF } from "../../shared/trains/trackPath";
import type { RouteStep, TrainLeg, TrainRoute } from "../../shared/trains/trainState";

/** A trip found on the track, and how long it is (m, from the middle of one station to the middle of the other). */
export interface Found {
  route: TrainRoute;
  length: number;
}

/** Turning back at a station counts as this many meters more: a train keeps going forward unless that is far longer. */
const REVERSE = 60;

interface Node {
  id: number;
  exit: number;
  cost: number;
  steps: RouteStep[];
  out: number;
  /** A trip that ends here: taken when it comes off the queue (so it is the shortest). */
  done?: Found;
}

/**
 * The shortest trip by track from station `from` to a station `accept` takes (not `from` itself), leaving by
 * either of its ports (a stopped train may set off either way). Trains run straight through pillars and any other
 * station, in at one port and out at the other, so every trip follows the track smoothly; at a pillar with two rails
 * on a side (a switch), both ways are tried. Unless turning back is much shorter it keeps going forward (out by `ahead`, the
 * locomotive first): on a loop a train runs round the circuit instead of turning back.
 */
export function findRoute(
  from: MachineState,
  machines: ReadonlyMap<number, MachineState>,
  rails: Iterable<RailState>,
  accept: (m: MachineState) => boolean,
  ahead = 0,
): Found | null {
  const list = [...rails];
  const start = (out: number) => RAIL.STATION_LEN / 2 + (out === ahead ? 0 : REVERSE);
  const open: Node[] = [0, 1].map((out) => ({ id: from.id, exit: out, cost: start(out), steps: [], out }));
  const seen = new Set<string>();
  while (open.length) {
    open.sort((a, b) => a.cost - b.cost);
    const n = open.shift() as Node;
    if (n.done) return n.done;
    const key = `${n.id}:${n.exit}`;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const r of list) {
      const fwd = r.a === n.id && r.aPort === n.exit;
      if (!fwd && !(r.b === n.id && r.bPort === n.exit)) continue;
      const [id, port] = fwd ? [r.b, r.bPort] : [r.a, r.aPort];
      const m = machines.get(id);
      if (!m) continue;
      const steps = [...n.steps, { rail: r.id, rev: !fwd }];
      const cost = n.cost + r.length;
      if (m.type === "train_station" && m.id !== from.id && accept(m)) {
        const length = cost + RAIL.STATION_LEN / 2;
        const route = { from: from.id, out: n.out, steps, to: m.id, in: port };
        const real = length - (n.out === ahead ? 0 : REVERSE);
        open.push({ id, exit: port, cost: length, steps, out: n.out, done: { route, length: real } });
      }
      const pass = m.type === "train_station" ? RAIL.STATION_LEN : 0;
      open.push({ id, exit: 1 - port, cost: cost + pass, steps, out: n.out });
    }
  }
  return null;
}

/** Which rail of its trip a train is on (0: still in the station it left). */
export function pieceOf(
  leg: TrainLeg,
  rails: ReadonlyMap<number, RailState>,
  machines: ReadonlyMap<number, MachineState>,
): number {
  const d = legDistance(leg.length, leg.t) + HALF;
  let edge = RAIL.STATION_LEN;
  let i = 0;
  for (const s of leg.route.steps) {
    if (d < edge) return i;
    i++;
    const r = rails.get(s.rail);
    edge += r?.length ?? 0;
    if (r && machines.get(s.rev ? r.a : r.b)?.type === "train_station") edge += RAIL.STATION_LEN;
  }
  return i;
}
