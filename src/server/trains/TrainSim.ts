import { capacity, dwell, storeSize, traction } from "../../shared/freight/config";
import type { MachineState } from "../../shared/net/protocol";
import type { Heightfield } from "../../shared/rules/beltCurve";
import { legDuration, TRAIN } from "../../shared/trains/motion";
import type { StationStatus, TrainLeg, TrainMode, TrainState, TrainStatus } from "../../shared/trains/trainState";
import { Blocks, priority } from "../freight/blocks";
import { network } from "../freight/nodes";
import { total } from "../machines/consumers";
import type { MachineSim } from "../machines/MachineSim";
import type { RailNet } from "./RailNet";
import { Tankers } from "./tankers";
import { type DockCtx, nextTrip, shift } from "./trainDock";
import { type Found, pieceOf } from "./trainRoutes";
import { savedTrains, trainView } from "./trainSave";

/** Seconds between batched updates (cargo moving, a train onto its next rail); departures and arrivals go at once. */
const FLUSH = 0.5;
export class TrainSim {
  readonly all = new Map<number, TrainState>();
  private nextId = 1;
  private readonly urgent = new Set<number>();
  private readonly dirty = new Set<number>();
  private readonly pieces = new Map<number, number>();
  private readonly acc = new Map<number, number>();
  private flushIn = 0;
  private readonly ctx: DockCtx;
  private blocks: Blocks;
  readonly tankers: Tankers;
  constructor(
    private readonly machines: MachineSim,
    private readonly rails: RailNet,
    world: Heightfield = { height: () => 0 },
  ) {
    this.blocks = new Blocks(machines, rails, world);
    this.tankers = new Tankers(machines);
    const wet = (id: number, t: TrainState) => this.tankers.room(id, t);
    this.ctx = { machines: machines.all, rails: rails.all, taken: (id, self) => this.taken(id, self), wet };
  }
  deploy(s: MachineState): TrainState {
    const t: TrainState = {
      ...{ id: this.nextId++, home: s.id, line: s.trainLine ?? 1, at: s.id, head: 0, leg: null },
      ...{ cargo: {}, status: "idle", wait: dwell(s) },
    };
    this.all.set(t.id, t);
    this.urgent.add(t.id);
    return t;
  }
  remove(id: number) {
    for (const m of [this.all, this.pieces, this.acc]) m.delete(id);
    this.urgent.delete(id);
    this.dirty.delete(id);
  }
  standing(id: number): TrainState | undefined {
    for (const t of this.all.values()) if (t.at === id) return t;
  }
  taken(id: number, self = -1): boolean {
    for (const t of this.all.values()) if (t.id !== self && (t.at === id || t.leg?.route.to === id)) return true;
    return false;
  }
  /** Is a train running on (or about to run on) rail `id`? */
  onRail(id: number): boolean {
    for (const t of this.all.values())
      if (t.leg?.route.steps.some((s) => s.rail === id) || this.blocks.tail(t).some((r) => r.id === id)) return true;
    return false;
  }
  list(): TrainState[] {
    return [...this.all.values()].map(trainView);
  }
  get next() {
    return this.nextId;
  }
  load(list: unknown[], next: number) {
    for (const t of savedTrains(
      list,
      (id) => this.machines.all.get(id),
      (id) => this.rails.all.get(id),
    ))
      this.all.set(t.id, t);
    this.nextId = Math.max(next, Math.max(0, ...this.all.keys()) + 1);
  }
  /** One step: every train moved, loaded or unloaded; the trains to send now. */
  tick(dt: number): TrainState[] {
    const order = [...this.all.values()].sort(
      (a, b) => priority(this.machines.all, b) - priority(this.machines.all, a),
    );
    for (const t of order) {
      const line = this.machines.all.get(t.home)?.trainLine ?? t.line;
      if (line !== t.line) this.urgent.add(t.id);
      t.line = line;
      if (t.leg) this.ride(t, t.leg, dt);
      else this.stand(t, dt);
    }
    this.blocks.signals(this.all);
    this.tankers.sync((id) => this.standing(id));
    for (const m of network(this.machines).stations) {
      const status = this.stationStatus(m);
      if (m.trainStatus === status) continue;
      m.trainStatus = status;
      this.machines.touch(m.id);
    }
    this.flushIn -= dt;
    if (this.flushIn <= 0) {
      this.flushIn = FLUSH;
      for (const id of this.dirty) this.urgent.add(id);
      this.dirty.clear();
    }
    const out = [...this.urgent].flatMap((id) => {
      const t = this.all.get(id);
      return t ? [trainView(t)] : [];
    });
    this.urgent.clear();
    return out;
  }
  private stationStatus(m: MachineState): StationStatus {
    const t = this.standing(m.id);
    if (t) return t.status;
    return this.taken(m.id) ? "inbound" : "empty";
  }
  private set(t: TrainState, status: TrainStatus) {
    if (t.status !== status) this.urgent.add(t.id);
    t.status = status;
  }
  private ride(t: TrainState, leg: TrainLeg, dt: number) {
    leg.t += dt * traction(t);
    if (leg.t >= legDuration(leg.length)) {
      t.origin = leg.route.from;
      t.at = leg.route.to;
      t.head = leg.lead ? 1 - leg.route.in : leg.route.in;
      t.leg = null;
      t.wait = dwell(this.machines.all.get(t.at)!);
      this.pieces.delete(t.id);
      this.set(t, "idle");
      this.urgent.add(t.id);
      return;
    }
    const piece = pieceOf(leg, this.rails.all, this.machines.all);
    if (piece !== this.pieces.get(t.id)) this.dirty.add(t.id);
    this.pieces.set(t.id, piece);
  }
  private stand(t: TrainState, dt: number) {
    const s = t.at === null ? undefined : this.machines.all.get(t.at);
    if (!s) return this.set(t, "no_route");
    const act: TrainMode | null = s.trainLine === t.line ? (s.trainMode ?? "load") : null;
    if (act && !s.powered) {
      t.wait = dwell(s);
      return this.set(t, "no_power");
    }
    if (act && this.transfer(t, s, act, dt)) {
      t.wait = dwell(s);
      return this.set(t, act === "load" ? "loading" : "unloading");
    }
    const next = nextTrip(t, s, act, this.ctx);
    if (typeof next === "string") {
      t.wait = dwell(s);
      return this.set(t, next);
    }
    t.wait = Math.max(0, t.wait - dt);
    if ((s.freight?.cooldown ?? 0) > 0) return this.set(t, "departing");
    if (t.wait > 0) return this.set(t, t.status === "dest_full" && t.wait < 0.26 ? "dest_full" : "departing");
    const candidate = { ...t, leg: { route: next.route, length: next.length, t: 0, lead: t.head === next.route.out } };
    if (!this.blocks.clear(next.route, t.id, this.all.values(), candidate)) {
      t.wait = 0.25;
      return this.set(t, "dest_full");
    }
    const f = s.freight;
    if (f?.interval) f.cooldown = f.interval;
    if (f?.stops?.length && f.stops[0] === next.route.to) f.stops.push(f.stops.shift()!);
    this.depart(t, next);
  }
  /** Move cargo between station and wagon at TRANSFER units/s; true while there is something to move. */
  private transfer(t: TrainState, s: MachineState, act: TrainMode, dt: number): boolean {
    const [from, to] = act === "load" ? [s.items, t.cargo] : [t.cargo, s.items];
    const room = act === "load" ? capacity(t) - total(t.cargo) : storeSize(s) - total(s.items);
    const can = Math.min(room, total(from));
    const wet = this.tankers.transfer(t, s, act, dt);
    if (wet) this.dirty.add(t.id);
    if (can <= 0) return wet;
    const acc = (this.acc.get(t.id) ?? 0) + TRAIN.TRANSFER * dt * (t.twin ? 2 : 1) * (s.freight?.hub ? 2 : 1);
    const n = Math.min(can, Math.floor(acc));
    this.acc.set(t.id, acc - n);
    const moved = n > 0 ? shift(from, to, n) : 0;
    if (moved > 0) {
      if (act === "unload") this.machines.industry.haul("rail", this.machines.all.get(t.origin ?? -1), s, moved);
      this.dirty.add(t.id);
      this.machines.touch(s.id);
    }
    return true;
  }
  private depart(t: TrainState, next: Found) {
    t.leg = { route: next.route, length: Math.round(next.length * 100) / 100, t: 0, lead: t.head === next.route.out };
    t.at = null;
    t.wait = 0;
    this.acc.delete(t.id);
    this.pieces.set(t.id, 0);
    this.set(t, "moving");
    this.urgent.add(t.id);
  }
}
