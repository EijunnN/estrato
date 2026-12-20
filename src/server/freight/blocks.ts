import { tailEnd, tailLength, tailRails } from "../../shared/freight/tail";
import type { MachineState } from "../../shared/net/protocol";
import type { Heightfield, Vec3 } from "../../shared/rules/beltCurve";
import { railEnd, railPath } from "../../shared/trains/railCurve";
import type { RailState } from "../../shared/trains/rails";
import type { TrainRoute, TrainState } from "../../shared/trains/trainState";
import type { MachineSim } from "../machines/MachineSim";
import type { RailNet } from "../trains/RailNet";
import { network } from "./nodes";
/** Reserve the whole journey atomically, including diamonds at grade. No partial locks. */
export class Blocks {
  private conflicts = new WeakMap<RailState, WeakMap<RailState, boolean>>();
  private cache = new WeakMap<RailState, Vec3[]>();
  constructor(
    private sim: MachineSim,
    private rails: RailNet,
    private world: Heightfield,
  ) {}
  private points(r: RailState) {
    const known = this.cache.get(r);
    if (known) return known;
    const a = this.sim.all.get(r.a),
      b = this.sim.all.get(r.b);
    if (!a || !b) return [];
    const pts = railPath(railEnd(a, r.aPort, this.world), railEnd(b, r.bPort, this.world), this.world).points;
    this.cache.set(r, pts);
    return pts;
  }
  private intersects(a: RailState, b: RailState) {
    if (a.id === b.id || a.a === b.a || a.a === b.b || a.b === b.a || a.b === b.b) return true;
    let row = this.conflicts.get(a);
    if (!row) {
      row = new WeakMap();
      this.conflicts.set(a, row);
    }
    const old = row.get(b);
    if (old !== undefined) return old;
    const hit = this.crosses(a, b);
    row.set(b, hit);
    return hit;
  }
  private bounds = new WeakMap<RailState, { x: number; z: number; right: number; bottom: number }>();
  private box(r: RailState, points: Vec3[]) {
    const known = this.bounds.get(r);
    if (known) return known;
    const xs = points.map((p) => p.x),
      zs = points.map((p) => p.z);
    const box = { x: Math.min(...xs), z: Math.min(...zs), right: Math.max(...xs), bottom: Math.max(...zs) };
    this.bounds.set(r, box);
    return box;
  }
  private crosses(a: RailState, b: RailState) {
    const pa = this.points(a),
      pb = this.points(b);
    if (!pa.length || !pb.length) return true;
    const u = this.box(a, pa),
      v = this.box(b, pb);
    if (u.right + 4 < v.x || v.right + 4 < u.x || u.bottom + 4 < v.z || v.bottom + 4 < u.z) return false;
    return pa.some((p) => pb.some((q) => Math.abs(p.y - q.y) < 4.5 && (p.x - q.x) ** 2 + (p.z - q.z) ** 2 < 10));
  }
  private tails = new WeakMap<
    TrainState,
    { version: number; length: number; id: number; port: number; rails: RailState[] }
  >();
  tail(t: TrainState) {
    const length = tailLength(t);
    if (!length) return [];
    const { id, port } = tailEnd(t);
    const version = this.rails.version;
    const prev = this.tails.get(t);
    if (prev && prev.version === version && prev.length === length && prev.id === id && prev.port === port)
      return prev.rails;
    const rails = tailRails(t, this.rails.all.values(), (i) => this.sim.all.get(i)?.type === "train_station").steps.map(
      (s) => s.rail,
    );
    this.tails.set(t, { length, id, port, version, rails });
    return rails;
  }
  private spans(route: TrainRoute) {
    return route.steps.flatMap((step) => this.rails.all.get(step.rail) ?? []);
  }
  clear(route: TrainRoute, self: number, trains: Iterable<TrainState>, candidate?: TrainState) {
    const spans = this.spans(route);
    if (candidate) spans.push(...this.tail(candidate));
    for (const other of trains) {
      if (other.id === self) continue;
      if (other.at !== null && spans.some((r) => r.a === other.at || r.b === other.at)) return false;
      const occupied = other.leg ? this.spans(other.leg.route) : [];
      occupied.push(...this.tail(other));
      if (occupied.some((a) => spans.some((b) => this.intersects(a, b)))) return false;
    }
    return true;
  }
  signals(trains: Map<number, TrainState>) {
    const red = new Set<number>(),
      stopped = new Map<number, TrainState>();
    for (const t of trains.values()) {
      if (t.at !== null) stopped.set(t.at, t);
      const spans = t.leg ? this.spans(t.leg.route) : [];
      spans.push(...this.tail(t));
      for (const r of spans) {
        red.add(r.a);
        red.add(r.b);
      }
    }
    for (const m of network(this.sim).nodes) {
      if (m.type !== "rail_pillar" && m.type !== "train_station") continue;
      const t = stopped.get(m.id);
      const consist = t ? `×${t.twin ? 2 : 1} · ${1 + (t.cars ?? 0)} × 300${t.tank ? " + 3000 L" : ""}` : undefined;
      const stop = red.has(m.id) || t?.status === "dest_full";
      if (!!m.red === stop && m.consist === consist) continue;
      m.red = stop;
      m.consist = consist;
      this.sim.touch(m.id);
    }
  }
}
export const priority = (all: Map<number, MachineState>, t: TrainState) =>
  Number(all.get(t.at ?? -1)?.freight?.priority ?? false);
