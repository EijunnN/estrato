import { TRAIN } from "../trains/motion";
import type { RailState } from "../trains/rails";
import { HALF } from "../trains/trackPath";
import type { TrainState } from "../trains/trainState";

export function tailLength(t: TrainState) {
  return ((t.cars ?? 0) + Number(!!t.twin) + Number(!!t.tank)) * TRAIN.SPACING;
}
/** The rear overhang is outside the departure station when pulling, outside the arrival station when pushing. */
export function tailEnd(t: TrainState) {
  if (!t.leg) return { id: t.at ?? t.home, port: 1 - t.head };
  const { lead, route } = t.leg;
  return lead ? { id: route.from, port: 1 - route.out } : { id: route.to, port: 1 - route.in };
}
/** Follow actual rails behind the platform. At a switch the oldest continuation wins deterministically. */
export function tailRails(t: TrainState, rails: Iterable<RailState>, station: (id: number) => boolean) {
  let { id, port } = tailEnd(t);
  let left = tailLength(t);
  const steps: { rail: RailState; rev: boolean; through: boolean }[] = [];
  const all = left > 0 ? [...rails] : [];
  while (left > 0) {
    let r: RailState | undefined;
    for (const s of all)
      if (((s.a === id && s.aPort === port) || (s.b === id && s.bPort === port)) && (!r || s.id < r.id)) r = s;
    if (!r || steps.some((step) => step.rail === r)) break;
    const rev = r.b === id;
    id = rev ? r.a : r.b;
    port = 1 - (rev ? r.aPort : r.bPort);
    left -= r.length;
    const through = left > 0 && station(id);
    steps.push({ rail: r, rev, through });
    if (through) left -= 2 * HALF;
  }
  return { steps, id, port, left };
}
