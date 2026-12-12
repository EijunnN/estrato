import type { Inventory, MachineState } from "../../shared/net/protocol";
import { botsOf, ROBOTS, towerActive } from "../../shared/robots/robots";
import { machineGroundY } from "../../shared/rules/placement";
import type { BuildDeps } from "../machines/BuildSystem";
import type { MachineSim } from "../machines/MachineSim";

type Point = { x: number; y: number; z: number };

/** What a bot is out doing: `land` runs when its flight and its work are over. */
export interface Flight {
  left: number;
  land(): void;
  /** The job it works for (so a cancelled job can call its bots off). */
  job?: number;
  /** What it carries to a player (personal logistics): goes back to its tower's buffer if the room is saved mid-air. */
  cargo?: Inventory;
}

interface Bot extends Point {
  flight?: Flight;
}

/** How high over its tower's foot a docked bot sits (the take-off deck, DOCK in tools/blender/machines/roboport.py). */
export const DOCK_Y = 8.7;

/**
 * The mini-drones of every roboport, as the server needs them: where each one is and when it is free again. A bot
 * flies straight to its task at ROBOTS.SPEED, works there, and is free where it stands; an idle one is back on its
 * tower. They only move while their tower works (power, not paused); clients animate each flight from "robot_fly".
 */
export class Fleet {
  private readonly bots = new Map<number, Bot[]>();

  constructor(
    private readonly sim: () => MachineSim,
    private readonly d: BuildDeps,
  ) {}

  dock(t: MachineState): Point {
    return { x: t.x, y: machineGroundY(t, this.d.world) + DOCK_Y, z: t.z };
  }

  /** A free bot of an active tower (its index), or -1. */
  idle(t: MachineState): number {
    return towerActive(t) ? this.of(t).findIndex((b) => !b.flight) : -1;
  }

  /** True while any bot of the tower is out. */
  flying(tower: number): boolean {
    return !!this.bots.get(tower)?.some((b) => b.flight);
  }

  /** Send bot `i` of `t` to `to`, to work there `work` s; `player`: who it hands its cargo to (for the clients). */
  send(t: MachineState, i: number, to: Point, work: number, flight: Omit<Flight, "left">, player?: number) {
    const bot = this.of(t)[i];
    if (!bot) return;
    const secs = Math.max(0.3, Math.hypot(to.x - bot.x, to.y - bot.y, to.z - bot.z) / ROBOTS.SPEED);
    Object.assign(bot, to);
    bot.flight = { ...flight, left: secs + work };
    const at = { x: to.x, y: to.y, z: to.z, secs: Math.round(secs * 100) / 100, work };
    this.d.broadcast({ t: "robot_fly", tower: t.id, bot: i, ...at, ...(player === undefined ? {} : { to: player }) });
  }

  tick(dt: number) {
    const all = this.sim().all;
    for (const [id, bots] of this.bots) {
      const t = all.get(id);
      if (!t) {
        this.bots.delete(id);
        continue;
      }
      if (!towerActive(t)) continue;
      for (const bot of bots) {
        const f = bot.flight;
        if (f) f.left -= dt;
        if (!f) Object.assign(bot, this.dock(t));
        else if (f.left <= 0) {
          bot.flight = undefined;
          f.land();
        }
      }
    }
  }

  /** Call off every flight of a job (its bots are free where they are). */
  cancel(job: number) {
    for (const bots of this.bots.values()) for (const b of bots) if (b.flight?.job === job) b.flight = undefined;
  }

  /** Cargo in the air right now, by tower. */
  transit(): Array<[number, Inventory]> {
    const out: Array<[number, Inventory]> = [];
    for (const [id, bots] of this.bots) for (const b of bots) if (b.flight?.cargo) out.push([id, b.flight.cargo]);
    return out;
  }

  /** The tower's bots, as many as it houses now (new ones start on the dock; only idle ones leave). */
  private of(t: MachineState): Bot[] {
    let bots = this.bots.get(t.id);
    if (!bots) {
      bots = [];
      this.bots.set(t.id, bots);
    }
    const n = botsOf(t);
    while (bots.length < n) bots.push(this.dock(t));
    while (bots.length > n && !bots.at(-1)?.flight) bots.pop();
    return bots;
  }
}
