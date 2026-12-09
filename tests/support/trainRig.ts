import type { ServerPlayer } from "../../src/server/state/players";
import type { MachineState } from "../../src/shared/net/protocol";
import type { TrainClientMsg } from "../../src/shared/net/trainMsgs";
import { railEnd, railPath } from "../../src/shared/trains/railCurve";
import { facingPort, railCost } from "../../src/shared/trains/rails";
import { WorldGen } from "../../src/shared/world/worldgen";
import { buildRig } from "./buildRig";

/** The world buildRig plays in. */
export const world = new WorldGen(5);

/**
 * A BuildSystem with a well-fueled generator: `station` and `pillar` put machines straight into its sim (stations
 * cabled to the generator), `join` lays a rail between two of them without the laying rules (the trains only need
 * its length), `run` / `until` tick it at 20 Hz and `say` sends a train message standing by the station it names.
 */
export function trainRig(inventory: ServerPlayer["inventory"] = {}) {
  const rig = buildRig(inventory);
  const { build, p } = rig;
  const gen = build.machines.add("generator", -300, -300, 0, 0, null);
  gen.fuel.coal = 999;
  const station = (x: number, z: number, rot = 0, set: Partial<MachineState> = {}) => {
    const m = build.machines.add("train_station", x, z, rot, 0, null);
    Object.assign(m, set);
    build.machines.addCable(gen.id, m.id, 1);
    return m;
  };
  const pillar = (x: number, z: number, rot = 0) => build.machines.add("rail_pillar", x, z, rot, 0, null);
  const join = (a: MachineState, b: MachineState) => {
    const aPort = facingPort(a, b.x, b.z, world);
    const bPort = facingPort(b, a.x, a.z, world);
    const path = railPath(railEnd(a, aPort, world), railEnd(b, bPort, world), world);
    return build.railway.rails.add(a.id, aPort, b.id, bPort, path.length, railCost(path.length));
  };
  const run = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds * 20); i++) build.tick(0.05);
  };
  /** Run until `done` (or `limit` seconds); the seconds it took. */
  const until = (done: () => boolean, limit = 600) => {
    let t = 0;
    while (!done() && t < limit) {
      build.tick(0.05);
      t += 0.05;
    }
    return t;
  };
  const say = (msg: TrainClientMsg & { t: "train" }) => {
    const m = build.machines.all.get(msg.id);
    p.state.x = (m?.x ?? 0) + 5;
    p.state.z = m?.z ?? 0;
    build.handle(p, msg);
  };
  const trains = () => [...build.railway.trains.all.values()];
  return { ...rig, gen, station, pillar, join, run, until, say, trains };
}
