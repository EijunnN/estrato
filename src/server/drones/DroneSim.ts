import type { ItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import {
  cruiseHeight,
  DRONE,
  type DronePhase,
  type DroneState,
  flightPos,
  LEG_SECONDS,
  OUTWARD,
  padOf,
  type Vec3,
} from "../../shared/drones/flight";
import type { DroneStatus } from "../../shared/net/droneMsgs";
import type { MachineState } from "../../shared/net/protocol";
import { machineGroundY } from "../../shared/rules/placement";
import { total } from "../machines/consumers";
import type { MachineSim } from "../machines/MachineSim";
import { savedFlights, flightView as view } from "./droneSave";
/**
 * The room's cargo drones, flown here and nowhere else. Each tick every drone port works out what its drone is doing
 * (droneStatus); a sending port with power, a charged drone and a load (a stack of BATCH, or anything left waiting
 * WAIT s) launches it with up to CARGO units of one item toward the receiver on its channel with the most room: six
 * legs cruising above the highest ground on the way. It unloads what fits and flies home with the rest; if the receiver
 * goes away (dismantled, sending, another channel) before it lands, it turns home with all its cargo. Nothing is lost.
 */
export class DroneSim {
  readonly flights = new Map<number, DroneState>();
  /** How long each sending port's small load (under BATCH) has sat on its pad without growing, and how big it was. */
  private readonly waiting = new Map<number, { n: number; t: number }>();
  constructor(
    private readonly machines: MachineSim,
    private readonly height: (x: number, z: number) => number,
  ) {}
  list(): DroneState[] {
    return [...this.flights.values()].map(view);
  }
  /** Restore saved flights (only those whose home port still stands with its drone). */
  load(list: unknown[]) {
    for (const f of savedFlights(list, (id) => this.machines.all.get(id))) this.flights.set(f.id, f);
  }
  /** One step: legs flown, trips started; the flights whose leg changed (to send) and the ports whose drone is home. */
  tick(dt: number): { changed: DroneState[]; ended: number[] } {
    const changed: DroneState[] = [];
    const ended: number[] = [];
    for (const f of this.flights.values()) {
      f.t += dt;
      if (OUTWARD.has(f.phase) && !this.receives(f)) {
        this.abort(f);
        changed.push(f);
      } else if (f.t >= f.dur) {
        if (this.next(f)) changed.push(f);
        else {
          this.flights.delete(f.id);
          ended.push(f.id);
        }
      }
    }
    for (const m of this.machines.all.values()) {
      if (m.type !== "drone_port") continue;
      const status = this.status(m, dt, changed);
      if (m.droneStatus !== status) {
        m.droneStatus = status;
        this.machines.touch(m.id);
      }
    }
    return { changed: changed.map(view), ended };
  }
  /** Is the flight's receiver still there, receiving on its home port's channel? */
  private receives(f: DroneState): boolean {
    const home = this.machines.all.get(f.id);
    const dst = this.machines.all.get(f.target);
    return dst?.type === "drone_port" && dst.droneMode === "receive" && dst.channel === home?.channel;
  }
  private pad(m: MachineState): Vec3 {
    return padOf(m, machineGroundY(m, { height: this.height }));
  }
  private leg(f: DroneState, phase: DronePhase, b: Vec3, dur: number, a: Vec3 = f.b) {
    Object.assign(f, { phase, a: { ...a }, b: { ...b }, dur: Math.max(0.4, dur), t: 0 });
  }
  /** On to the next leg when one ends; false once the drone is back on its home pad (its cargo unloaded there). */
  private next(f: DroneState): boolean {
    const home = this.machines.all.get(f.id);
    const dst = this.machines.all.get(f.target);
    const cruise = (m: MachineState) => ({ ...this.pad(m), y: f.cruise });
    const far = (m: MachineState) => Math.hypot(m.x - f.b.x, m.z - f.b.z);
    if (f.phase === "takeoff" && dst) this.leg(f, "outbound", cruise(dst), far(dst) / DRONE.SPEED);
    else if (f.phase === "outbound" && dst) this.leg(f, "landing", this.pad(dst), LEG_SECONDS.landing);
    else if (f.phase === "landing" && dst) {
      this.unload(f, dst);
      this.leg(f, "return_takeoff", cruise(dst), LEG_SECONDS.return_takeoff);
    } else if (!home) return false;
    else if (f.phase === "return_takeoff") this.leg(f, "returning", cruise(home), far(home) / DRONE.RETURN_SPEED);
    else if (f.phase === "returning") this.leg(f, "return_landing", this.pad(home), LEG_SECONDS.return_landing);
    else {
      this.unload(f, home, true);
      home.recharge = DRONE.RECHARGE;
      this.machines.touch(home.id);
      return false;
    }
    return true;
  }
  /** Turn home from wherever it is, keeping its cargo: down if still over its own pad, else up to cruise and back. */
  private abort(f: DroneState) {
    const home = this.machines.all.get(f.id);
    const p = flightPos(f, Math.min(f.t, f.dur));
    if (!home) return this.leg(f, "return_landing", p, 0, p);
    const pad = this.pad(home);
    const climb = Math.max(1, f.cruise - pad.y);
    if (f.phase === "takeoff")
      this.leg(f, "return_landing", pad, (LEG_SECONDS.return_landing * (p.y - pad.y)) / climb, p);
    else if (f.phase === "outbound") {
      this.leg(f, "returning", { ...pad, y: f.cruise }, Math.hypot(pad.x - p.x, pad.z - p.z) / DRONE.RETURN_SPEED, p);
    } else
      this.leg(f, "return_takeoff", { ...p, y: f.cruise }, (LEG_SECONDS.return_takeoff * (f.cruise - p.y)) / climb, p);
  }
  /** Put the cargo into a port: what fits at a receiver (the rest stays aboard), all of it back home. */
  private unload(f: DroneState, m: MachineState, all = false) {
    if (!f.cargo) return;
    const [item, n] = f.cargo;
    const fit = all ? n : Math.max(0, Math.min(n, MACHINES.drone_port.capacity - total(m.items)));
    if (fit > 0) {
      m.items[item] = (m.items[item] ?? 0) + fit;
      if (!all) this.machines.industry.haul("drone", this.machines.all.get(f.id), m, fit);
      this.machines.touch(m.id);
    }
    f.cargo = n - fit > 0 ? [item, n - fit] : null;
  }
  /** What a port's drone is doing; a sending port that can, launches it here. */
  private status(m: MachineState, dt: number, changed: DroneState[]): DroneStatus {
    if (m.hasDrone && this.flights.has(m.id)) return "away";
    if (m.droneMode === "receive") {
      const inbound = [...this.flights.values()].some((f) => f.target === m.id && OUTWARD.has(f.phase));
      return inbound ? "inbound" : "receive";
    }
    if (!m.hasDrone) return "none";
    if (m.standby) return "standby";
    if (!m.powered) return "no_power";
    if ((m.recharge ?? 0) > 0) return "charging";
    const best = this.receiver(m);
    if (!best) return "no_target";
    if (best.free <= 0) return "full";
    const [item, n] = (Object.entries(m.items) as [ItemId, number][]).reduce<[ItemId | null, number]>(
      (top, [id, k]) => (k > top[1] ? [id, k] : top),
      [null, 0],
    );
    if (!item) {
      this.waiting.delete(m.id);
      return "dock";
    }
    if (n < DRONE.BATCH) {
      const w = this.waiting.get(m.id);
      const t = w?.n === n ? w.t + dt : 0; // a belt still feeding it: wait for a full stack
      this.waiting.set(m.id, { n, t });
      if (t < DRONE.WAIT) return "dock";
    }
    this.waiting.delete(m.id);
    changed.push(this.launch(m, best.port, item, Math.min(n, DRONE.CARGO, best.free)));
    return "away";
  }
  /** The receiving port on `m`'s channel with the most room (room counts what drones are already bringing). */
  private receiver(m: MachineState): { port: MachineState; free: number } | null {
    let best: { port: MachineState; free: number } | null = null;
    for (const r of this.machines.all.values()) {
      if (r.type !== "drone_port" || r.droneMode !== "receive" || r.channel !== m.channel) continue;
      let free = MACHINES.drone_port.capacity - total(r.items);
      for (const f of this.flights.values()) if (f.target === r.id && OUTWARD.has(f.phase)) free -= f.cargo?.[1] ?? 0;
      if (!best || free > best.free) best = { port: r, free };
    }
    return best;
  }
  private launch(m: MachineState, dst: MachineState, item: ItemId, n: number): DroneState {
    const left = (m.items[item] ?? 0) - n;
    if (left > 0) m.items[item] = left;
    else delete m.items[item];
    this.machines.touch(m.id);
    const a = this.pad(m);
    const cruise = cruiseHeight(this.height, a, this.pad(dst), MACHINES.drone_port.height - DRONE.PAD_Y);
    const f: DroneState = {
      ...{ id: m.id, target: dst.id, phase: "takeoff", a, b: { ...a, y: cruise } },
      ...{ dur: LEG_SECONDS.takeoff, t: 0, cruise, cargo: [item, n] },
    };
    this.flights.set(m.id, f);
    return f;
  }
}
