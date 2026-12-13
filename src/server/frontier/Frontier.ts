import type { CapsuleState } from "../../shared/capsules/capsule";
import type { ClientMsg } from "../../shared/net/protocol";
import { type CapsuleSave, CapsuleSystem } from "../capsules/CapsuleSystem";
import { GravitySystem } from "../gravity/GravitySystem";
import { LogicSystem } from "../logic/LogicSystem";
import type { BuildDeps, BuildSystem } from "../machines/BuildSystem";
import { type RobotSave, RobotSystem } from "../robots/RobotSystem";
import type { ServerPlayer } from "../state/players";

/** A system of the room: it says which client messages are its own, and takes them. */
export interface Handler {
  handles(msg: ClientMsg): boolean;
  handle(p: ServerPlayer, msg: never): void;
}

/** What v24 adds to a room's save. */
export interface FrontierSave extends Partial<CapsuleSave> {
  robots?: Partial<RobotSave>;
}

/**
 * The "Frontera Autónoma" systems of a room, behind one door: crashed capsules and the alternative recipes they give,
 * the logic network, and the roboports. It also gives the build systems what they ask of these: which alternative
 * recipes the colony may use, when a roboport is too busy to dismantle, and blueprint stamps built by robots.
 */
export class Frontier {
  readonly capsules: CapsuleSystem;
  readonly logic: LogicSystem;
  readonly robots: RobotSystem;
  readonly gravity: GravitySystem;

  constructor(build: BuildSystem, d: BuildDeps, sandbox: () => boolean) {
    this.capsules = new CapsuleSystem(d, () => build.machines, sandbox);
    this.logic = new LogicSystem(d, () => build.machines);
    this.robots = new RobotSystem(build, d);
    this.gravity = new GravitySystem(
      () => build.machines,
      () => build.structures.all.values(),
      () => ({ all: build.belts.all.values(), publish: (b) => d.broadcast({ t: "belts", list: [b] }) }),
    );
    d.alts = (recipe) => this.capsules.allowed(recipe);
    d.busy = (id) => this.robots.busy(id);
    d.robotStamp = (p, bp, at) => this.robots.stamp(p, bp, at);
  }

  private get systems() {
    return [this.capsules, this.logic, this.robots, this.gravity] as const;
  }

  handles(msg: ClientMsg): boolean {
    return this.systems.some((s) => s.handles(msg));
  }

  handle(p: ServerPlayer, msg: ClientMsg) {
    for (const s of this.systems) if (s.handles(msg)) return s.handle(p, msg as never);
  }

  tick(dt: number, players: Iterable<ServerPlayer>) {
    this.logic.tick(dt);
    this.capsules.tick(dt);
    this.robots.tick(players, dt);
    this.gravity.tick(dt);
  }

  /** What a joining player needs of it (part of the welcome). */
  view(): { capsules: CapsuleState[]; alts: string[]; robots: ReturnType<RobotSystem["views"]> } {
    return { capsules: this.capsules.list(), alts: [...this.capsules.alts], robots: this.robots.views() };
  }

  save(): FrontierSave {
    return { ...this.capsules.save(), robots: this.robots.save() };
  }

  /** After the machines are back (jobs and cargo in the air refer to their towers). Nothing before v24. */
  load(s: FrontierSave) {
    this.capsules.load(s);
    this.robots.load(s.robots);
  }
}
