import { Frontier } from "../../../src/server/frontier/Frontier";
import { type BuildDeps, BuildSystem } from "../../../src/server/machines/BuildSystem";
import { Inventories } from "../../../src/server/state/Inventories";
import type { ServerPlayer } from "../../../src/server/state/players";
import type { ItemId } from "../../../src/shared/data/items";
import { freshTech } from "../../../src/shared/data/tech";
import type { Inventory, MachineState, ServerMsg } from "../../../src/shared/net/protocol";
import { emptyGear } from "../../../src/shared/net/survivalMsgs";
import { WorldGen } from "../../../src/shared/world/worldgen";

type Msg<T extends ServerMsg["t"]> = Extract<ServerMsg, { t: T }>;

/** Every unit of `item` in the storages, towers' buffers and backpacks given. */
export const count = (item: ItemId, ...holders: Array<MachineState | ServerPlayer>) =>
  holders.reduce((n, h) => n + (("items" in h ? h.items : h.inventory)[item] ?? 0), 0);

/**
 * The build systems and the frontier ones (capsules, logic, robots) of a room, ticked by hand, with players that stand
 * wherever a test puts them. Not a sandbox unless asked: alternative recipes start locked.
 */
export function frontierRig(opts: { sandbox?: boolean; seed?: number } = {}) {
  const sent: ServerMsg[] = [];
  const inv = new Inventories();
  const world = new WorldGen(opts.seed ?? 5);
  const deps: BuildDeps = {
    world,
    now: () => 0,
    send: (_, m) => sent.push(m),
    broadcast: (m) => sent.push(m),
    give: (q, item, n) => inv.give(q, item, n),
    fits: (q, items) => inv.fits(q, items),
    syncInventory: () => {},
    // Everything researched: tests of the frontier systems are not about the tech tree.
    research: { state: freshTech(true), needs: () => 0, deliver: () => false, contribute: () => 0 },
  };
  const build = new BuildSystem(deps);
  const frontier = new Frontier(build, deps, () => !!opts.sandbox);
  const players: ServerPlayer[] = [];
  const join = (name: string, x: number, z: number, inventory: Inventory = {}) => {
    const state = { x, y: world.height(x, z), z, yaw: 0, pitch: 0, flags: 0 };
    const info = { id: players.length + 1, name, hue: 20 };
    const p = {
      info,
      ownerKey: `key-${name}`,
      joined: true,
      state,
      inventory,
      gear: emptyGear(),
      hp: 100,
    } as ServerPlayer;
    players.push(p);
    return p;
  };
  const goTo = (p: ServerPlayer, at: { x: number; z: number }) => {
    p.state = { ...p.state, x: at.x, y: world.height(at.x, at.z), z: at.z };
  };
  /** Run everything for `seconds` in 0.1 s steps (`each` before every step). */
  const run = (seconds: number, each?: () => void) => {
    for (let t = 0; t < seconds - 1e-9; t += 0.1) {
      each?.();
      build.tick(0.1);
      frontier.tick(0.1, players);
    }
  };
  const all = <T extends ServerMsg["t"]>(t: T) => sent.filter((m): m is Msg<T> => m.t === t);
  const last = <T extends ServerMsg["t"]>(t: T) => all(t).at(-1);
  /** A machine put straight into the room (no kit, no placement rules), with fields set. */
  const add = (type: MachineState["type"], x: number, z: number, set: Partial<MachineState> = {}) =>
    Object.assign(build.machines.add(type, x, z, 0, 0, null), set);
  /** A generator full of logs, far away, cabled to `m`. */
  const feed = (m: MachineState, logs = 40) => {
    const gen = add("generator", m.x - 30, m.z - 30, { fuel: { logs } });
    build.machines.addCable(gen.id, m.id, 3);
    return gen;
  };
  return { build, frontier, deps, world, sent, players, join, goTo, run, all, last, add, feed };
}
