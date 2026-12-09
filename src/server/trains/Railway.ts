import type { ItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import type { ClientMsg, MachineState } from "../../shared/net/protocol";
import type { TrainClientMsg } from "../../shared/net/trainMsgs";
import { TRAIN } from "../../shared/trains/motion";
import type { RailState } from "../../shared/trains/rails";
import { isTrainMode, type TrainState } from "../../shared/trains/trainState";
import type { BuildDeps } from "../machines/BuildSystem";
import type { MachineSim } from "../machines/MachineSim";
import type { ServerPlayer } from "../state/players";
import { RailNet } from "./RailNet";
import { type PillarPlacer, RailSystem, type Removal } from "./RailSystem";
import { TrainSim } from "./TrainSim";

/** Players change a station from this far beyond its footprint (as any machine). */
const USE_REACH = 4.5;
const KINDS: ReadonlySet<string> = new Set(["rail", "railPillar", "unrail", "train"]);
const isLine = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= TRAIN.LINES;
const finite = (...v: unknown[]) => v.every((n) => typeof n === "number" && Number.isFinite(n));

/** The railway as saved: rails, trains and the next ids. */
export interface RailwaySave {
  rails: RailState[];
  trains: TrainState[];
  next: { rail: number; train: number };
}

/**
 * The room's railway: the track players lay (RailSystem over RailNet), the stations they set up (load or unload, a
 * line, putting a train on or taking it back, all checked: everything comes from the network) and the trains running
 * on it (TrainSim): "trains" messages when they change, "untrain" when one is taken back.
 */
export class Railway {
  readonly rails = new RailNet();
  readonly trains: TrainSim;
  private readonly laying: RailSystem;

  constructor(
    private readonly machines: MachineSim,
    private readonly d: BuildDeps,
    place: PillarPlacer,
  ) {
    this.trains = new TrainSim(machines, this.rails);
    this.laying = new RailSystem(this.rails, machines, d, place, (id) => this.trains.onRail(id));
  }

  handles(msg: ClientMsg): msg is TrainClientMsg {
    return KINDS.has(msg.t);
  }

  handle(p: ServerPlayer, msg: TrainClientMsg) {
    if (msg.t === "rail" && finite(msg.a, msg.b)) this.laying.rail(p, msg.a, msg.b);
    else if (msg.t === "railPillar" && finite(msg.from, msg.x, msg.z)) this.laying.pillar(p, msg.from, msg.x, msg.z);
    else if (msg.t === "unrail" && finite(msg.rail)) this.laying.unrail(p, msg.rail);
    else if (msg.t === "train") this.station(p, msg);
  }

  tick(dt: number) {
    const changed = this.trains.tick(dt);
    if (changed.length) this.d.broadcast({ t: "trains", list: changed });
  }

  /** Why a station or pillar cannot be dismantled now, or null. */
  busy(id: number): string | null {
    if (this.trains.standing(id)) return "Hay un tren en la estación: retíralo antes";
    if ([...this.trains.all.values()].some((t) => t.home === id)) return "Tiene un tren asignado: retíralo antes";
    if (this.rails.of(id).some((r) => this.trains.onRail(r.id))) return "Un tren circula por sus vías";
    return null;
  }

  /** Taking up the rails of a machine being dismantled (pillars they leave bare go too). */
  detach(id: number): Removal {
    return this.laying.removal(this.rails.of(id), id) ?? { back: [], apply: () => {} };
  }

  save(): RailwaySave {
    return {
      rails: this.rails.list(),
      trains: this.trains.list(),
      next: { rail: this.rails.next, train: this.trains.next },
    };
  }

  /** Restore a save (after the machines): rails whose ends stand, then the trains on them. */
  load(s: { rails?: RailState[]; trains?: unknown[]; next?: Partial<RailwaySave["next"]> }) {
    const stands = (id: number) => this.machines.all.has(id);
    this.rails.load(Array.isArray(s.rails) ? s.rails : [], s.next?.rail ?? 1, stands);
    this.trains.load(Array.isArray(s.trains) ? s.trains : [], s.next?.train ?? 1);
  }

  private station(p: ServerPlayer, msg: Extract<TrainClientMsg, { t: "train" }>) {
    const m = typeof msg.id === "number" ? this.machines.all.get(msg.id) : undefined;
    if (
      m?.type !== "train_station" ||
      Math.hypot(p.state.x - m.x, p.state.z - m.z) > MACHINES[m.type].radius + USE_REACH
    )
      return;
    let changed = false;
    if (msg.op === "mode" && isTrainMode(msg.mode) && m.trainMode !== msg.mode) {
      m.trainMode = msg.mode;
      changed = true;
    } else if (msg.op === "line" && isLine(msg.line) && m.trainLine !== msg.line) {
      m.trainLine = msg.line;
      changed = true;
    } else if (msg.op === "deploy") changed = this.deploy(p, m);
    else if (msg.op === "retire") changed = this.retire(p, m);
    if (changed) this.machines.touch(m.id);
  }

  /** A train from the player onto a free station (none stopped there or on its way). */
  private deploy(p: ServerPlayer, m: MachineState): boolean {
    if (this.trains.taken(m.id)) return this.fail(p, "La estación ya tiene un tren o uno está llegando");
    if ((p.inventory.train ?? 0) < 1) return this.fail(p, "No llevas ningún tren eléctrico");
    p.inventory.train = (p.inventory.train ?? 0) - 1;
    this.d.syncInventory(p);
    this.trains.deploy(m);
    return true;
  }

  /** The train stopped here back to the player with all its cargo: only if everything fits. */
  private retire(p: ServerPlayer, m: MachineState): boolean {
    const t = this.trains.standing(m.id);
    if (!t) return this.fail(p, "No hay ningún tren parado en esta estación");
    const back = [["train", 1], ...Object.entries(t.cargo)] as Array<[ItemId, number]>;
    if (!this.d.fits(p, back)) return this.fail(p, "Inventario lleno: no cabe el tren con su carga");
    for (const [item, n] of back) this.d.give(p, item, n);
    this.trains.remove(t.id);
    this.d.broadcast({ t: "untrain", ids: [t.id] });
    return true;
  }

  private fail(p: ServerPlayer, reason: string): false {
    this.d.send(p, { t: "built", ok: false, reason });
    return false;
  }
}
