import { MACHINES } from "../../shared/data/machines";
import { DRONE, type DroneState } from "../../shared/drones/flight";
import { type DroneClientMsg, isDroneMode } from "../../shared/net/droneMsgs";
import type { ClientMsg, MachineState } from "../../shared/net/protocol";
import type { BuildDeps } from "../machines/BuildSystem";
import type { MachineSim } from "../machines/MachineSim";
import type { ServerPlayer } from "../state/players";
import { DroneSim } from "./DroneSim";

/** Players change a port from this far beyond its footprint (as any machine). */
const USE_REACH = 4.5;

/**
 * Drone ports as players set them up (send or receive, the channel, putting the drone on its pad or taking it off,
 * all checked: everything comes from the network) and the drones' flights as the room sees them: a "drones" message
 * whenever a leg starts, "undrone" when a drone is back on its pad. Clients fly them in between.
 */
export class DroneSystem {
  readonly sim: DroneSim;

  constructor(
    private readonly machines: MachineSim,
    private readonly d: BuildDeps,
  ) {
    this.sim = new DroneSim(machines, (x, z) => d.world.height(x, z));
  }

  /** The flights as saved and sent to joining players; restored from a save (after the machines). */
  list(): DroneState[] {
    return this.sim.list();
  }

  load(list: unknown[]) {
    this.sim.load(list);
  }

  handles(msg: ClientMsg): msg is DroneClientMsg {
    return msg.t === "drone";
  }

  handle(p: ServerPlayer, msg: DroneClientMsg) {
    const m = typeof msg.id === "number" ? this.machines.all.get(msg.id) : undefined;
    if (m?.type !== "drone_port" || Math.hypot(p.state.x - m.x, p.state.z - m.z) > MACHINES[m.type].radius + USE_REACH)
      return;
    const changed =
      msg.op === "mode"
        ? this.mode(m, msg.mode)
        : msg.op === "channel"
          ? this.channel(m, msg.channel)
          : msg.op === "install"
            ? this.install(p, m)
            : msg.op === "remove" && this.remove(p, m);
    if (changed) this.machines.touch(m.id);
  }

  tick(dt: number) {
    const { changed, ended } = this.sim.tick(dt);
    if (changed.length) this.d.broadcast({ t: "drones", list: changed });
    if (ended.length) this.d.broadcast({ t: "undrone", ids: ended });
  }

  /** Why a port cannot be dismantled now (its drone is in the air), or null. */
  busy(id: number): string | null {
    return this.sim.flights.has(id) ? "Su dron está en vuelo: espera a que vuelva al puerto" : null;
  }

  private mode(m: MachineState, mode: unknown): boolean {
    if (!isDroneMode(mode) || m.droneMode === mode) return false;
    m.droneMode = mode;
    return true;
  }

  private channel(m: MachineState, ch: unknown): boolean {
    if (!Number.isInteger(ch) || (ch as number) < 1 || (ch as number) > DRONE.CHANNELS || m.channel === ch)
      return false;
    m.channel = ch as number;
    return true;
  }

  /** One drone from the player onto the pad; it charges before its first flight. */
  private install(p: ServerPlayer, m: MachineState): boolean {
    if (m.hasDrone) return this.fail(p, "Este puerto ya tiene su dron");
    if ((p.inventory.drone ?? 0) < 1) return this.fail(p, "No llevas ningún dron de carga");
    p.inventory.drone = (p.inventory.drone ?? 0) - 1;
    this.d.syncInventory(p);
    m.hasDrone = true;
    m.recharge = DRONE.RECHARGE;
    return true;
  }

  /** The drone back to the player: only from the pad, and only if it fits. */
  private remove(p: ServerPlayer, m: MachineState): boolean {
    if (!m.hasDrone) return false;
    const busy = this.busy(m.id);
    if (busy) return this.fail(p, busy);
    if (!this.d.fits(p, [["drone", 1]])) return this.fail(p, "Inventario lleno: no cabe el dron");
    this.d.give(p, "drone", 1);
    m.hasDrone = false;
    m.recharge = 0;
    return true;
  }

  private fail(p: ServerPlayer, reason: string): false {
    this.d.send(p, { t: "built", ok: false, reason });
    return false;
  }
}
