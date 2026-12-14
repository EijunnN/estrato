import { techDone } from "../../shared/data/tech";
import type { HorizonDeed } from "../../shared/horizon/catalog";
import type { HorizonCommand } from "../../shared/horizon/model";
import { t } from "../../shared/i18n/t";
import type { Deed } from "../../shared/orbit/catalog";
import type { Command, Pilot, Point, Save, View } from "../../shared/orbit/model";
import { distance, initial, pilot, rocks } from "../../shared/orbit/model";
import { isPole } from "../../shared/rules/network";
import { isEphemeral } from "../access/OperatorRegistry";
import { far, Horizon } from "../horizon/Horizon";
import type { BuildDeps, BuildSystem } from "../machines/BuildSystem";
import type { ServerPlayer } from "../state/players";
import { build, freight, industry, rig, supply } from "./industry";
import { home, move } from "./motion";
import { assemble, board } from "./port";
import { terminal } from "./terminal";
export class Orbit {
  state = initial();
  crew = new Map<string, Pilot>();
  private vectors = new Map<number, Point & { age: number }>();
  private wait = 0.5;
  private sync = 0;
  private mine = new Map<number, number>();
  readonly belt;
  /** Proyecto Horizonte (G8): it shares this station's stock and crew. */
  readonly deep: Horizon;
  constructor(
    seed: number,
    readonly factory: BuildSystem,
    readonly deps: BuildDeps,
    readonly players: Map<number, ServerPlayer>,
    readonly note: (d: Deed | HorizonDeed) => void,
  ) {
    this.belt = rocks(seed);
    this.deep = new Horizon(seed, this, deps, note);
  }
  save(): Save {
    return structuredClone({ state: this.state, crew: [...this.crew].filter(([key]) => !isEphemeral(key)) });
  }
  load(save?: Save) {
    if (save) {
      this.state = save.state;
      this.crew = new Map(save.crew);
      if (!this.state.time)
        for (const [key, q] of this.crew)
          if (q.zone === "seat") {
            if (this.state.up) home(q);
            else this.crew.delete(key);
          }
    }
  }
  view(): View {
    const crew = [];
    for (const player of this.players.values()) {
      const p = this.crew.get(player.ownerKey);
      if (p && player.joined && !far(p)) crew.push({ ...p, ...player.info });
    }
    return { state: this.state, crew };
  }
  away(p: ServerPlayer) {
    return this.crew.has(p.ownerKey);
  }
  leave(p: ServerPlayer) {
    this.vectors.delete(p.info.id);
    this.mine.delete(p.info.id);
    const q = this.crew.get(p.ownerKey);
    if (q?.zone === "seat" && !this.state.time && this.state.up) home(q);
    if (isEphemeral(p.ownerKey) || (q?.zone === "seat" && !this.state.time)) this.crew.delete(p.ownerKey);
  }
  handle(p: ServerPlayer, m: Command | HorizonCommand) {
    if (m.t === "horizon") return this.deep.handle(p, m);
    if (!this.deps.research || !techDone(this.deps.research.state, "orbit")) return;
    const error = this.act(p, m);
    if (m.op === "move") return;
    if (error) this.deps.send(p, { t: "built", ok: false, reason: error });
    else {
      this.deps.syncInventory(p);
      this.publish();
    }
  }
  private publish() {
    this.deps.broadcast({ t: "orbital", view: this.view() });
  }
  private act(p: ServerPlayer, m: Command) {
    const s = this.state,
      op = m.op,
      id = p.info.id;
    const a = this.crew.get(p.ownerKey) ?? pilot();
    if (far(a)) return op === "move" ? undefined : t("orbitOps.outOfStation");
    if (op === "move") {
      if (a.zone !== "station" && a.zone !== "eva") return;
      const q = m.point;
      if (q && [q.x, q.y, q.z].every(Number.isFinite) && Math.hypot(q.x, q.y, q.z) <= 1.001)
        this.vectors.set(id, { x: q.x, y: q.y, z: q.z, age: 0 });
      return;
    }
    const free = !!this.deps.research?.state.sandbox;
    if (op === "port") return assemble(this, p, a, op, free);
    if (!s.port) return t("orbitOps.buildPortFirst");
    if (
      a.zone === "ground" &&
      Math.hypot(p.state.x - s.port.x, p.state.z - s.port.z) > 24 &&
      !["rescue", "route"].includes(op)
    )
      return t("orbitOps.nearPort");
    if (op === "ship" && a.zone === "ground") return assemble(this, p, a, op, free);
    if (op === "rescue") {
      const target = this.players.get(m.index ?? id);
      const suit = target && this.crew.get(target.ownerKey);
      if (target && suit?.zone === "eva") {
        this.vectors.delete(target.info.id);
        home(suit);
      }
      return;
    }
    if (["board", "launch", "leave", "recall", "escape"].includes(op)) return board(this, p, a, op);
    if (a.zone === "station" || a.zone === "eva") {
      if (op === "boots") {
        a.boots = !a.boots;
        return;
      }
      if (op === "pin") {
        s.pin = { x: a.x, y: a.y, z: a.z };
        return;
      }
      if (op === "rig" && a.zone === "eva") return rig(s, a, this.belt, free);
      if (op === "mine" && a.zone === "eva") {
        const rock = this.belt.find((b) => distance(a, b) < b.radius + 5);
        if (!rock) return t("orbitOps.nearRock");
        if ((this.mine.get(id) ?? 0) > 0) return;
        this.mine.set(id, 1);
        if ((s.stock[rock.ore] ?? 0) > 9996) return t("orbitOps.stockFull");
        s.stock[rock.ore] = (s.stock[rock.ore] ?? 0) + 3;
        this.note("rock");
        return;
      }
      if (["build", "remove", "copy", "paste"].includes(op)) return build(s, a, m, free);
    }
    return terminal(this, p, a, m);
  }
  tick(dt: number) {
    this.deep.tick(dt);
    const s = this.state,
      port = s.port;
    if (!port) return;
    const sim = this.factory.machines;
    if (!sim.all.has(port.pole))
      port.pole = [...sim.all.values()].find((m) => isPole(m) && Math.hypot(m.x - port.x, m.z - port.z) < 24)?.id ?? 0;
    sim.portLoad = port.pole;
    s.power = !!this.deps.research?.state.sandbox || (!!port.pole && sim.fed(port.pole) > 0.98);
    if (s.time) {
      s.time = Math.max(0, s.time - dt);
      if (!s.time) {
        s.up = !s.up;
        for (const [key, q] of this.crew)
          if (q.zone === "seat") {
            if (s.up) {
              home(q);
              this.note("dock");
            } else this.crew.delete(key);
          }
        this.publish();
      }
    }
    for (const p of this.players.values()) {
      const q = this.crew.get(p.ownerKey),
        id = p.info.id;
      if (!q || q.zone === "seat" || far(q)) continue;
      const v = this.vectors.get(id);
      if (v) v.age += dt;
      move(q, v && v.age < 0.35 ? v : { x: 0, y: 0, z: 0 }, s, this.belt, dt, this.note);
      if (this.mine.has(id)) this.mine.set(id, this.mine.get(id)! - dt);
    }
    this.sync -= dt;
    this.wait -= dt;
    if (this.wait <= 1e-8) {
      this.wait = 0.5;
      industry(s, 0.5, this.belt, this.note);
      const store = s.freight?.store;
      const refill = supply(s, sim.all);
      if (refill) sim.touch(refill);
      freight(s, sim.all, 0.5, this.note, sim.industry);
      if (store || s.freight) sim.touch(store ?? s.freight!.store);
      this.publish();
    } else if (this.sync <= 0 && this.crew.size) {
      this.sync = 0.1;
      this.deps.broadcast({ t: "crew", crew: this.view().crew });
    }
  }
}
