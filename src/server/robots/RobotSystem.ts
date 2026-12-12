import type { Blueprint } from "../../shared/blueprints/blueprint";
import { type Anchor, planStamp } from "../../shared/blueprints/plan";
import type { Target } from "../../shared/build/dismantle";
import { freshTech } from "../../shared/data/tech";
import type { ClientMsg, Inventory } from "../../shared/net/protocol";
import type { RobotClientMsg } from "../../shared/robots/msgs";
import { coveringTower, type Requests, ROBOTS, type RobotJob } from "../../shared/robots/robots";
import { badTargets, reachable } from "../build/MassDismantle";
import type { BuildDeps, BuildSystem } from "../machines/BuildSystem";
import type { ServerPlayer } from "../state/players";
import { Fleet } from "./Fleet";
import { buildJob, finished, place, ready, type ServerJob, settled, stands } from "./jobs";
import { PersonalLogistics } from "./personal";
import { landTransit, soundJobs } from "./robotSave";
import { minus, stock, takeFrom, zoneStorages, zoneStore } from "./supply";
import { overlaps, takeDown, teardownJob } from "./teardown";
import { towerOp } from "./towerOps";

export interface RobotSave {
  jobs: ServerJob[];
  requests: Record<string, Requests>;
  /** Cargo that was in the air when the room was saved, by tower: it lands in the tower's buffer on load. */
  transit: Array<[number, Inventory]>;
  next: number;
}

/**
 * Roboports at work (shared/robots): blueprint stamps built piece by piece with materials reserved from the
 * storages of the tower's zone, batches taken down into those storages, and personal logistics. A job's materials
 * are held by the job from the moment it is ordered: each piece built uses its share, and whatever is left when the
 * job ends, fails or is cancelled goes back to the storages (or the tower's buffer), so nothing is lost or doubled.
 */
export class RobotSystem {
  readonly fleet: Fleet;
  readonly personal: PersonalLogistics;
  private readonly jobs = new Map<number, ServerJob>();
  private readonly claimed = new Map<number, Set<number>>();
  private nextId = 1;

  constructor(
    private readonly b: BuildSystem,
    private readonly d: BuildDeps,
  ) {
    this.fleet = new Fleet(() => b.machines, d);
    this.personal = new PersonalLogistics(() => b.machines, d, this.fleet);
  }

  handles(msg: ClientMsg): msg is RobotClientMsg {
    return ["robot_cancel", "robot_requests", "robot_bots", "robot_dismantle"].includes(msg.t);
  }

  handle(p: ServerPlayer, msg: RobotClientMsg) {
    if (msg.t === "robot_requests") return this.personal.set(p, msg.list);
    const job = msg.t === "robot_cancel" ? this.jobs.get(msg.id) : undefined;
    if (job) this.end(job, `Obra cancelada por ${p.info.name}`);
    const why =
      msg.t === "robot_cancel"
        ? job ? null : "Esa obra ya terminó" // biome-ignore format: one line per message kind
        : msg.t === "robot_bots"
          ? towerOp(this.b.machines, this.d, this.fleet, p, msg.id, msg.op)
          : this.dismantle(p, msg.targets);
    this.d.send(p, { t: "robot_result", ok: !why, ...(why ? { reason: why } : {}) });
  }

  /** Order a blueprint built by the bots of the tower that covers `at`; null when the job is on, else why not. */
  stamp(p: ServerPlayer, bp: Blueprint, at: Anchor): string | null {
    const { machines, structures, trees } = this.b;
    const tower = coveringTower(machines.all.values(), at.x, at.z);
    if (!tower) return "Ninguna torre robótica activa cubre ese punto";
    if (this.jobs.size >= ROBOTS.JOB_MAX) return "Demasiadas obras en curso: espera a que acabe una";
    const storages = zoneStorages(this.b.machines.all, tower);
    const pending = [...this.jobs.values()].flatMap((j) => j.specs.filter((_, i) => !settled(j, i)));
    const plan = planStamp(bp, at, {
      ...{
        world: this.d.world,
        inventory: stock(storages),
        tech: this.d.research?.state ?? freshTech(),
        alts: this.d.alts,
      },
      machines: [...machines.all.values(), ...pending.flatMap((s) => (s.k === "m" ? [{ ...s, node: null }] : []))],
      structures: [...structures.all.values(), ...pending.flatMap((s) => (s.k === "s" ? [{ ...s, id: -1 }] : []))],
      ...{ felled: (t: number) => trees.felled.has(t), from: p.state },
    });
    if (plan.reason)
      return plan.reason.startsWith("Faltan")
        ? `En los almacenes de la zona ${plan.reason.toLowerCase()}`
        : plan.reason;
    if (!takeFrom(storages, plan.cost, (id) => machines.touch(id)))
      return "Los almacenes de la zona ya no tienen los materiales";
    const job = buildJob(this.nextId++, tower.id, p.info, bp, plan);
    this.jobs.set(job.view.id, job);
    this.d.broadcast({ t: "robot_jobs", list: [job.view] });
    return null;
  }

  /** Why a machine cannot be dismantled now: a tower with jobs or bots out. */
  busy(id: number): string | null {
    if ([...this.jobs.values()].some((j) => j.view.tower === id))
      return "La torre tiene obras en curso: cancélalas antes";
    return this.fleet.flying(id) ? "Sus mini-drones están en vuelo: espera a que vuelvan" : null;
  }

  tick(players: Iterable<ServerPlayer>, dt: number) {
    this.fleet.tick(dt);
    for (const job of [...this.jobs.values()]) this.dispatch(job);
    this.personal.tick(players, dt);
  }

  views(): RobotJob[] {
    return [...this.jobs.values()].map((j) => j.view);
  }

  save(): RobotSave {
    const jobs = structuredClone([...this.jobs.values()]);
    return { jobs, requests: this.personal.save(), transit: structuredClone(this.fleet.transit()), next: this.nextId };
  }

  /** Jobs resume where they were (pieces a bot was flying to are simply flown to again); cargo in the air lands. */
  load(saved: Partial<RobotSave> | undefined) {
    for (const j of soundJobs(saved?.jobs, this.b.machines.all)) this.jobs.set(j.view.id, j);
    landTransit(saved?.transit, this.b.machines.all);
    this.personal.load(saved?.requests);
    this.nextId = Math.max(Number(saved?.next) || 1, ...[...this.jobs.keys()].map((id) => id + 1));
  }

  /** Give every free bot of the job's tower the next piece that is ready. */
  private dispatch(job: ServerJob) {
    const tower = this.b.machines.all.get(job.view.tower);
    if (!tower || finished(job)) return this.end(job, tower ? undefined : "Torre desmontada");
    const claimed = this.claimed.get(job.view.id) ?? new Set<number>();
    this.claimed.set(job.view.id, claimed);
    const open = [...job.view.pieces.keys()].filter((i) => !claimed.has(i) && ready(job, i));
    if (!open.length || this.fleet.idle(tower) < 0) return;
    // Slabs that would not stand yet wait for their neighbors; with none in flight and none standing, they give up.
    const firm = open.filter((i) => stands(this.b, this.d, job, i));
    for (const i of firm.length || claimed.size ? firm : open) {
      const piece = job.view.pieces[i];
      const bot = this.fleet.idle(tower);
      if (bot < 0 || !piece) return;
      claimed.add(i);
      const land = () => this.settle(job, i);
      this.fleet.send(tower, bot, { x: piece.x, y: piece.y + 1.8, z: piece.z }, ROBOTS.WORK_SECONDS, {
        job: job.view.id,
        land,
      });
    }
  }

  /** A bot has done its work on piece `i`: it stands (or is gone), or could not be. */
  private settle(job: ServerJob, i: number) {
    this.claimed.get(job.view.id)?.delete(i);
    const spec = job.specs[i];
    if (!spec || this.jobs.get(job.view.id) !== job) return;
    const refund = spec.k === "x" ? takeDown(this.b, this.d, spec.target) : null;
    const ok = spec.k === "x" ? !!refund : place(this.b, this.d, job, i);
    if (refund) zoneStore(this.b.machines, job.view.tower, refund);
    else if (ok) minus(job.held, job.costs[i] ?? {});
    (ok ? job.view.done : job.view.failed).push(i);
    this.d.broadcast({ t: "robot_piece", job: job.view.id, piece: i, ok });
    if (finished(job)) this.end(job);
  }

  /** Close a job: what it still holds goes back to the storages of its zone (or its tower's buffer). */
  private end(job: ServerJob, reason?: string) {
    this.jobs.delete(job.view.id);
    this.claimed.delete(job.view.id);
    this.fleet.cancel(job.view.id);
    zoneStore(this.b.machines, job.view.tower, job.held);
    job.held = {};
    const failed = job.view.failed.length;
    const note =
      reason ?? (failed ? `${failed} pieza${failed === 1 ? "" : "s"} sin colocar: materiales devueltos` : undefined);
    this.d.broadcast({ t: "robot_end", job: job.view.id, ...(note ? { reason: note } : {}) });
  }

  /** Order a batch taken down by bots, into the storages of the zone; null when the job is on. */
  private dismantle(p: ServerPlayer, targets: Target[]): string | null {
    if (badTargets(targets)) return "Selección no válida";
    if (!reachable(this.b, this.d, p, targets)) return "Pieza ausente o demasiado lejos";
    const tower = coveringTower(this.b.machines.all.values(), p.state.x, p.state.z);
    if (!tower) return "Ninguna torre robótica activa cubre esta zona";
    if (this.jobs.size >= ROBOTS.JOB_MAX) return "Demasiadas obras en curso: espera a que acabe una";
    if (overlaps(this.jobs.values(), targets) || targets.some((t) => t.kind === "machine" && t.id === tower.id))
      return "Esa selección ya está en una obra, o incluye la propia torre";
    const job = teardownJob(this.b, this.d, this.nextId++, tower.id, p.info.name, targets);
    this.jobs.set(job.view.id, job);
    this.d.broadcast({ t: "robot_jobs", list: [job.view] });
    return null;
  }
}
