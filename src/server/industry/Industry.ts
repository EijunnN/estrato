import type { ItemId } from "../../shared/data/items";
import {
  capacity,
  contract,
  distance,
  PARALLEL_SECONDS,
  projects,
  type Transport,
  unlocked,
} from "../../shared/industry/contracts";
import { fresh, type Order, type Progress, type Report, sample } from "../../shared/industry/state";
import type { Inventory, MachineState, ServerMsg } from "../../shared/net/protocol";
import { entries } from "../../shared/vehicles/rover";
import { restore } from "./restore";

const add = (bag: Inventory, item: ItemId, n: number) => {
  bag[item] = (bag[item] ?? 0) + n;
};
const filled = (bill: Inventory, got: Inventory) => entries(bill).every(([item, n]) => (got[item] ?? 0) >= n);
type Site = Pick<MachineState, "x" | "z">;

/** One shared work order. Only actual outputs, accepted belt items and unloaded freight enter the ledger. */
export class Industry {
  running = 0;
  private lastParallel = 0;
  private p = fresh();
  private seconds = 0;
  private recent = sample();
  private history: Inventory[] = [];
  private last: Inventory | null = null;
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
      p.revision++;
      this.inSync = 0;
    }
    return true;
  }
  get speed() {
    return capacity(this.p.step);
  }
  get target() {
    return contract(this.p.step);
  }
  save(): Progress {
    return structuredClone(this.p);
  }
  load(raw: unknown, clearedPhase = 0) {
    this.p = restore(raw);
    const p = this.p;
    // Pre-G9 worlds and untouched optional contracts inherit milestones already passed.
    if (!p.active && !p.certified && !p.rail && !p.drone && !entries(p.cargo).length && !entries(p.orbit).length)
      p.step = Math.max(p.step, projects.filter((c) => c.phase <= clearedPhase).length);
  }
  report(): Report {
    return structuredClone({
      ...this.p,
      running: this.running,
      lastParallel: this.lastParallel,
      recent: this.recent,
      history: this.history,
      last: this.last,
      elapsed: Math.floor(this.p.elapsed),
    });
  }
  command(m: Order, { phase, completed }: { phase: number; completed: boolean }, sandbox: boolean) {
    const p = this.p;
    if (m.revision !== p.revision || typeof m.active !== "boolean" || m.active === p.active) return false;
    if (!m.active && !sandbox && p.step < projects.length) return false;
    if (m.active && !unlocked(p.step, phase, completed, sandbox)) return false;
    p.active = m.active;
    p.revision++;
    if (!p.certified) {
      p.batch = {};
      p.streak = 0;
      p.parallel = 0;
      p.elapsed = 0;
      this.last = null;
    }
    this.inSync = 0;
    return true;
  }
  produce(item: ItemId, n: number) {
    add(this.recent.made, item, n);
    if (this.p.active && !this.p.certified && this.target.rate[item]) add(this.p.batch, item, n);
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
    const take = p.active ? Math.min(n, (this.target.orbit[item] ?? 0) - (p.orbit[item] ?? 0)) : 0;
    if (take > 0) add(p.orbit, item, take);
    return take;
  }
  haul(mode: Transport, from: Site | undefined, to: Site, n: number) {
    if (!from || Math.hypot(from.x - to.x, from.z - to.z) < distance[mode]) return;
    this.recent[mode] += n;
    if (this.p.active) this.p[mode] = Math.min(this.target[mode], this.p[mode] + n);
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
      const orbital = entries(c.orbit);
      const pending = orbital.length > 0 && p.supply < c.minutes;
      if (!p.certified || pending) {
        if (!p.certified && this.running >= c.machines) p.parallel += dt;
        p.elapsed += dt;
        if (p.elapsed >= 60 - 1e-8) {
          if (pending && orbital.every(([id, n]) => (p.orbit[id] ?? 0) >= Math.ceil((n * (p.supply + 1)) / c.minutes)))
            p.supply++;
          if (!p.certified) {
            this.last = p.batch;
            this.lastParallel = p.parallel;
            p.streak = p.parallel >= PARALLEL_SECONDS - 1e-8 && filled(c.rate, p.batch) ? p.streak + 1 : 0;
            p.certified = p.streak >= c.minutes;
          }
          p.batch = {};
          p.parallel = 0;
          p.elapsed = Math.max(0, p.elapsed - 60);
        }
      }
      if (
        (!orbital.length || p.supply >= c.minutes) &&
        p.certified &&
        p.rail >= c.rail &&
        p.drone >= c.drone &&
        filled(c.orbit, p.orbit) &&
        filled(c.cargo, p.cargo)
      ) {
        this.p = { ...fresh(), revision: p.revision + 1, step: p.step + 1 };
        this.last = null;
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
