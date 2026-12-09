import type { BuildMsg } from "../../src/server/machines/BuildSystem";
import type { ServerPlayer } from "../../src/server/state/players";
import type { DroneClientMsg } from "../../src/shared/net/droneMsgs";
import type { MachineState } from "../../src/shared/net/protocol";
import { buildRig } from "./buildRig";

/**
 * A BuildSystem with a fueled generator and drone ports placed straight into its machine sim (`port`), each cabled
 * to the generator; `run` ticks it at 20 Hz, `say` sends a message as player `p`, standing by
 * the machine it names.
 */
export function droneRig(inventory: ServerPlayer["inventory"] = {}) {
  const rig = buildRig(inventory);
  const { build, p } = rig;
  const gen = build.machines.add("generator", 0, 0, 0, 0, null);
  gen.fuel.coal = 200;
  const port = (x: number, z: number, set: Partial<MachineState> = {}) => {
    const m = build.machines.add("drone_port", x, z, 0, 0, null);
    Object.assign(m, set);
    if (set.hasDrone && set.recharge === undefined) m.recharge = 0;
    build.machines.addCable(gen.id, m.id, 3);
    return m;
  };
  const run = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds * 20); i++) build.tick(0.05);
  };
  /** Run until `done` (or `limit` seconds); the seconds it took. */
  const until = (done: () => boolean, limit = 300) => {
    let t = 0;
    while (!done() && t < limit) {
      build.tick(0.05);
      t += 0.05;
    }
    return t;
  };
  /** A message from player `p`, standing by machine `msg.id`. */
  const say = (msg: DroneClientMsg | Extract<BuildMsg, { t: "machine" }>) => {
    const m = build.machines.all.get(msg.id);
    p.state.x = m?.x ?? 0;
    p.state.z = (m?.z ?? 0) + 4;
    build.handle(p, msg);
  };
  const flight = (m: MachineState) => build.drones.sim.flights.get(m.id);
  return { ...rig, gen, port, run, until, say, flight };
}
