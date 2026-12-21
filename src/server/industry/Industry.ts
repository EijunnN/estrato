import type { ItemId } from "../../shared/data/items";
import type { FluidKind } from "../../shared/fluids/kinds";
import { receiptCap, serviceOnline } from "../../shared/industry/continuity";
import {
  capacity,
  contract,
  distance,
  projects,
  type Transport,
  through,
  unlocked,
} from "../../shared/industry/contracts";
import { fresh, type Order, type Progress, type Report, sample } from "../../shared/industry/state";
import type { Inventory, MachineState, ServerMsg } from "../../shared/net/protocol";
import { entries } from "../../shared/vehicles/rover";
import { contributor } from "./contribution";
import { advance, type Log } from "./minute";
import { restore } from "./restore";

const add = (bag: Inventory, item: ItemId, n: number) => {
  bag[item] = (bag[item] ?? 0) + n;
};
type Site = Pick<MachineState, "x" | "z">;

/** One shared work order. Only actual outputs, accepted belt items and unloaded freight enter the ledger. */
export class Industry {
  running = 0;
  received = false;
  private log: Log = { last: null, lastParallel: 0 };
  private cached?: ReturnType<typeof contract>;
  private current?: Progress;
  private match?: ReturnType<typeof contributor>;
  get eligible() {
    if (!this.measuring || !this.p.integrated) return undefined;
    const target = this.target;
    this.match ??= contributor(target);
    return this.match;
  }
  service(ms: Iterable<MachineState>, dt: number) {
    if (!this.measuring || !this.p.integrated) return;
    const kind = this.target.specialty;
    if (!kind) return;
    for (const m of ms)
      if (serviceOnline(m, kind)) {
        this.p.service = (this.p.service ?? 0) + dt;
        break;
      }
  }
  private p = fresh();
  private seconds = 0;
  private recent = sample();
  private history: Inventory[] = [];
  private inSync = 0;
  private previous = "";
  get level() {
    return this.p.step;
  }
  /** Start the mandatory project once. Never reset a partially completed window. */
  requireProject(phase: number) {
    const p = this.p;
    if (p.step >= projects.length || this.target.phase > phase) return false;
    if (!p.active) {
      p.active = true;
      p.integrated = true;
      p.revision++;
      this.inSync = 0;
    }
    return true;
  }
  get speed() {
    return capacity(this.p.step);
  }
  get target() {
    if (this.current !== this.p || !this.cached || this.current.step !== this.p.step) {
      this.current = this.p;
      this.match = undefined;
      this.cached = contract(this.p.step, this.p.classic);
    }
    return this.cached;
  }
  save(): Progress {
    return structuredClone(this.p);
  }
  load(raw: unknown, clearedPhase = 0, version = 26) {
    this.p = restore(raw, version);
    this.log = { last: null, lastParallel: 0 };
    const p = this.p;
    // Pre-G9 worlds and untouched optional contracts inherit milestones already passed.
    if (!p.active && !p.certified && !p.rail && !p.drone && !entries(p.cargo).length && !entries(p.orbit).length)
      p.step = Math.max(p.step, through(clearedPhase));
  }
  report(): Report {
    return structuredClone({
      ...this.p,
      running: this.running,
      received: this.received,
      ...this.log,
      recent: this.recent,
      history: this.history,
      elapsed: Math.floor(this.p.elapsed),
    });
  }
  command(m: Order, { phase, completed }: { phase: number; completed: boolean }, sandbox: boolean) {
    const p = this.p;
    if (m.revision !== p.revision || typeof m.active !== "boolean" || m.active === p.active) return false;
    if (!m.active && !sandbox && p.step < projects.length) return false;
    if (m.active && !unlocked(p.step, phase, completed, sandbox)) return false;
    p.active = m.active;
    if (m.active && sandbox && p.step >= projects.length && !p.integrated) p.integrated = false;
    if (m.active && !sandbox && !p.classic) p.integrated = true;
    p.revision++;
    if (!p.certified) {
      p.batch = {};
      delete p.service;
      delete p.wet;
      delete p.burned;
      delete p.blocked;
      p.streak = 0;
      p.parallel = 0;
      p.elapsed = 0;
      this.log = { last: null, lastParallel: 0 };
    }
    this.inSync = 0;
    return true;
  }
  produce(item: ItemId, n: number) {
    add(this.recent.made, item, n);
    if (this.p.active && !this.p.certified && this.target.rate[item]) add(this.p.batch, item, n);
  }
  /** Litres a well or a plant just made, energy a generator fed by pipe just gave (kJ), time plants stood clogged. */
  flow(kind: FluidKind, litres: number) {
    if (this.measuring && this.target.wet?.[kind])
      this.p.wet = { ...this.p.wet, [kind]: (this.p.wet?.[kind] ?? 0) + litres };
  }
  burn(kJ: number) {
    if (this.measuring && this.target.burnKW) this.p.burned = (this.p.burned ?? 0) + kJ;
  }
  clog(seconds: number, id?: number) {
    this.log.blockedBy = id;
    if (this.measuring && this.target.clean) this.p.blocked = (this.p.blocked ?? 0) + seconds;
  }
  /** A project that watches its plants' outlets is being measured now. */
  get watching() {
    return this.measuring && !!this.target.clean;
  }
  private get measuring() {
    return this.p.active && !this.p.certified;
  }
  needs(item: ItemId) {
    return this.p.active ? Math.max(0, (this.target.cargo[item] ?? 0) - (this.p.cargo[item] ?? 0)) : 0;
  }
  deliver(item: ItemId) {
    if (!this.needs(item)) return false;
    add(this.p.cargo, item, 1);
    add(this.recent.sent, item, 1);
    return true;
  }
  /** Offload only the contracted amount. All excess stays in orbital storage. */
  orbit(item: ItemId, n: number) {
    const p = this.p;
    const take = p.active
      ? Math.min(n, Math.max(0, receiptCap(p, this.target.orbit[item] ?? 0) - (p.orbit[item] ?? 0)))
      : 0;
    if (take > 0) add(p.orbit, item, take);
    return take;
  }
  haul(mode: Transport, from: Site | undefined, to: Site, n: number) {
    if (!from || Math.hypot(from.x - to.x, from.z - to.z) < distance[mode]) return;
    this.recent[mode] += n;
    if (this.p.active)
      this.p[mode] = Math.max(this.p[mode], Math.min(receiptCap(this.p, this.target[mode] ?? 0), this.p[mode] + n));
  }
  tick(dt: number, send: (msg: ServerMsg) => void) {
    this.seconds += dt;
    if (this.seconds >= 60 - 1e-8) {
      this.seconds = Math.max(0, this.seconds - 60);
      this.history = [this.recent.made, ...this.history].slice(0, 6);
      this.recent = sample();
    }
    const p = this.p,
      c = this.target;
    if (p.active) {
      if (advance(p, c, this.log, this.running, dt)) {
        this.p = { ...fresh(), revision: p.revision + 1, step: p.step + 1 };
        this.log = { last: null, lastParallel: 0 };
        this.inSync = 0;
      }
    }
    this.inSync -= dt;
    if (this.inSync > 0) return;
    this.inSync = 1;
    const report = this.report(),
      key = JSON.stringify(report);
    if (key === this.previous) return;
    this.previous = key;
    send({ t: "industry", report });
  }
}
