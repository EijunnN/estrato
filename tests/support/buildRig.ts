import { type BuildDeps, BuildSystem } from "../../src/server/machines/BuildSystem";
import { Inventories } from "../../src/server/state/Inventories";
import type { ServerPlayer } from "../../src/server/state/players";
import type { ServerMsg } from "../../src/shared/net/protocol";
import { WorldGen } from "../../src/shared/world/worldgen";

/** A player standing at the origin, as BuildSystem sees one. */
export const standing = (id: number, inventory: ServerPlayer["inventory"]) =>
  ({ info: { id, name: `P${id}`, hue: 0 }, state: { x: 0, y: 0, z: 0 }, inventory }) as ServerPlayer;

/** A BuildSystem with recording deps and the real inventory rules; `p` is a first player at the origin. */
export function buildRig(inventory: ServerPlayer["inventory"] = {}, research?: BuildDeps["research"]) {
  const sent: ServerMsg[] = [];
  const inv = new Inventories();
  const build = new BuildSystem({
    world: new WorldGen(5),
    now: () => 0,
    send: (_, m) => sent.push(m),
    broadcast: (m) => sent.push(m),
    give: (q, item, n) => inv.give(q, item, n),
    fits: (q, items) => inv.fits(q, items),
    syncInventory: () => {},
    research,
  });
  return { build, p: standing(1, inventory), sent };
}
