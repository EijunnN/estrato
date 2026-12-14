import { BUILD_REACH } from "../../shared/data/machines";
import { t } from "../../shared/i18n/t";
import { type ClientMsg, PlayerFlags } from "../../shared/net/protocol";
import { NO_CHARGE } from "../../shared/vehicles/hover";
import type { RoverClientMsg } from "../../shared/vehicles/msgs";
import { parked, type RoverState, type SavedRover } from "../../shared/vehicles/rover";
import { exitPoint, height, type Road } from "../../shared/vehicles/roverPhysics";
import type { BuildDeps, BuildSystem } from "../machines/BuildSystem";
import type { ServerPlayer } from "../state/players";
import { foot, ground, limits, recharge, steer } from "./hoverOps";
import { NO_FUEL, transfer, unload } from "./operations";

export class RoverSystem {
  private all = new Map<number, RoverState>();
  private seats = new Map<number, RoverState>();
  private last = new Map<number, number>();
  private horns = new Map<number, number>();
  private next = 1;
  constructor(
    private build: BuildSystem,
    private d: BuildDeps,
  ) {}
  handles(m: ClientMsg): m is RoverClientMsg {
    return typeof m.t === "string" && m.t.startsWith("rover_");
  }
  list() {
    return [...this.all.values()];
  }
  save() {
    return this.list().map((r) => ({ ...r, ...parked }));
  }
  load(list: SavedRover[] = []) {
    for (const r of list) {
      this.all.set(r.id, { ...r, ...parked });
      this.next = Math.max(this.next, r.id + 1);
    }
  }
  driving(p: ServerPlayer) {
    return this.seats.has(p.info.id);
  }
  private road(at: { x: number; z: number }): Road {
    const { trees, machines, structures } = this.build;
    return {
      world: this.d.world,
      machines: [...machines.all.values()].filter((m) => Math.abs(at.x - m.x) < 32 && Math.abs(at.z - m.z) < 32),
      structures: [...structures.all.values()].filter((s) => Math.abs(at.x - s.x) < 18 && Math.abs(at.z - s.z) < 18),
      rovers: this.list(),
      felled: (id) => trees.felled.has(id),
    };
  }
  private publish(r: RoverState) {
    this.d.broadcast({ t: "rovers", list: [r] });
  }
  private follow(p: ServerPlayer, r: RoverState) {
    const { x, y, z, yaw } = r;
    Object.assign(p.state, { x, y, z, yaw, flags: PlayerFlags.Driving });
  }
  leave(p: ServerPlayer, revived = false) {
    const r = this.seats.get(p.info.id);
    if (!r) return;
    if (!revived) Object.assign(p.state, exitPoint(this.road(r), foot(r)), { flags: 0 });
    this.seats.delete(p.info.id);
    this.last.delete(r.id);
    Object.assign(r, parked);
    this.publish(r);
  }
  tick() {
    recharge(
      this.build.machines.all.values(),
      this.list(),
      (id) => this.build.machines.touch(id),
      (r) => this.publish(r),
    );
    for (const r of this.seats.values())
      if (r.speed && this.d.now() - this.last.get(r.id)! > 750) {
        r.speed = 0;
        this.publish(r);
      }
  }
  handle(p: ServerPlayer, m: RoverClientMsg) {
    const reply = (reason?: string, correction?: RoverState) =>
      this.d.send(p, { t: "rover_result", ok: !reason, reason, correction });
    const id = p.info.id,
      now = this.d.now(),
      pos = p.state;
    if (m.t === "rover_exit") {
      const seat = this.seats.get(id);
      if (!seat) return reply(t("fleet.notDriving"));
      const exit = exitPoint(this.road(seat), foot(seat));
      if (!exit) return reply(t("fleet.noExitSpace"));
      this.leave(p);
      return this.d.send(p, { t: "rover_result", ok: true, exit });
    }
    if (m.t === "rover_place") {
      const { x, z, yaw } = m,
        kind = m.kind === "hover" ? "hover" : undefined,
        item = kind ?? "rover";
      if (
        this.driving(p) ||
        ![x, z, yaw].every((n) => Number.isFinite(n) && Math.abs(n) < 1e7) ||
        Math.hypot(x - pos.x, z - pos.z) > BUILD_REACH
      )
        return reply(t("fleet.outOfReach"));
      if (!p.inventory[item]) return reply(kind ? t("fleet.needHover") : t("fleet.needRover"));
      const d = this.road({ x, z }),
        y = height(d, x, z, pos.y);
      const r: RoverState = {
        id: this.next,
        x,
        y,
        z,
        yaw,
        pitch: 0,
        roll: 0,
        hue: p.info.hue,
        lights: false,
        trunk: {},
        fuel: {},
        fuelMJ: 0,
        ...parked,
        ...(kind ? { kind } : {}),
      };
      const g = ground(d, { ...r, y: kind ? y + 0.9 : y });
      if (g.reason) return reply(g.reason);
      r.pitch = g.pitch;
      r.roll = g.roll;
      r.y = g.y;
      this.next++;
      this.all.set(r.id, r);
      p.inventory[item] = (p.inventory[item] ?? 1) - 1;
      this.d.syncInventory(p);
      this.publish(r);
      return reply();
    }
    const r = this.all.get(m.id);
    if (!r || Math.hypot(pos.x - r.x, pos.y - foot(r).y, pos.z - r.z) > 6) return reply(t("fleet.vehicleFar"));
    switch (m.t) {
      case "rover_drive": {
        if (r.driver !== id) return reply(t("fleet.notDriving"));
        const dt = Math.min(0.35, (now - this.last.get(r.id)!) / 1000);
        const initial = Math.abs(r.speed);
        const error = steer(r, m, this.road(r), dt);
        const [accel, top] = limits(r);
        if (error) {
          if (r.speed && (error === NO_FUEL() || error === NO_CHARGE())) {
            r.speed = 0;
            this.publish(r);
          }
          return reply(error, r);
        }
        // Carry unused time across jittery WebSocket deliveries, never more than 150 ms.
        const elapsed = Math.max(
          (Math.abs(r.speed) - initial) / accel,
          Math.hypot(pos.x - r.x, pos.z - r.z) / Math.min(top, initial + accel * dt || 0.01),
        );
        this.last.set(r.id, now - 1000 * Math.min(0.15, Math.max(0, dt - elapsed)));
        this.follow(p, r);
        this.publish(r);
        return;
      }
      case "rover_board":
        if (this.driving(p) || r.driver !== null) return reply(t("fleet.seatTaken"));
        r.driver = id;
        this.seats.set(id, r);
        this.last.set(r.id, now - 150);
        this.follow(p, r);
        break;
      case "rover_horn":
        if (r.driver === id && now - (this.horns.get(r.id) ?? -1000) > 450) {
          this.horns.set(r.id, now);
          this.d.broadcast({ t: "rover_horn", id: r.id });
        }
        return;
      case "rover_lights":
        if ((r.driver !== null && r.driver !== id) || typeof m.on !== "boolean") return reply(t("fleet.lightsLocked"));
        r.lights = m.on;
        break;
      case "rover_op": {
        if (r.speed) return reply(t("fleet.stopRover"));
        const error = transfer(this.d, p, r, m);
        if (error) return reply(error);
        break;
      }
      case "rover_pickup": {
        if (r.driver !== null) return reply(t("fleet.seatTaken"));
        const error = unload(this.d, p, r);
        if (error) return reply(error);
        this.all.delete(r.id);
        this.horns.delete(r.id);
        this.d.broadcast({ t: "rover_remove", id: r.id });
        return reply();
      }
      default:
        return reply(t("fleet.badOperation"));
    }
    this.publish(r);
    reply();
  }
}
