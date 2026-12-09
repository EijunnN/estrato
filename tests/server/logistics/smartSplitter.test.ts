import { expect, test } from "bun:test";
import type { BuildSystem } from "../../../src/server/machines/BuildSystem";
import { routerOp } from "../../../src/server/machines/routerOps";
import type { ServerPlayer } from "../../../src/server/state/players";
import type { FilterRule } from "../../../src/shared/data/ports";
import type { Inventory, MachineState } from "../../../src/shared/net/protocol";
import { buildRig } from "../../support/buildRig";

const HALF_PI = Math.PI / 2;
const run = (build: BuildSystem, seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 20); i++) build.tick(0.05);
};
const lay = (build: BuildSystem, p: ServerPlayer, a: MachineState, aPort: number, b: MachineState, bPort: number) => {
  const before = build.belts.all.size;
  build.handle(p, { t: "belt", a: a.id, aPort, b: b.id, bPort });
  expect(build.belts.all.size).toBe(before + 1);
};

/**
 * A smart splitter at the origin facing +Z, fed from a storage to the south holding `source`, with a storage on
 * each output: front (port 1), +X (port 2) and -X (port 3). Its rules are set through the wrist-menu op.
 */
function rig(source: Inventory, rules: FilterRule[]) {
  const { build, p, sent } = buildRig({ belt: 80 });
  const m = build.machines;
  const src = m.add("storage", 0, -12, -HALF_PI, 30, null); // output at (0, -9.61) facing +Z
  const sp = m.add("smart_splitter", 0, 0, 0, 30, null);
  const outs = [m.add("storage", 2.39, 13, 0, 30, null), m.add("storage", 16, 0, 0, 30, null)];
  outs.push(m.add("storage", -16, 0, Math.PI, 30, null));
  lay(build, p, src, 1, sp, 0);
  for (const [i, o] of outs.entries()) lay(build, p, sp, i + 1, o, 0);
  for (const [port, rule] of rules.entries()) build.handle(p, { t: "machine", id: sp.id, op: "filter", port, rule });
  src.items = { ...source };
  return { build, p, sent, src, sp, outs };
}

test("a smart splitter sends coal to output 1 and ferrite ore to output 2, and coal that output 1 cannot take overflows to 3", () => {
  const { build, sp, outs } = rig({ coal: 40, ferrite_ore: 20 }, ["coal", "ferrite_ore", "overflow"]);
  expect(sp.filters).toEqual(["coal", "ferrite_ore", "overflow"]);
  const [front, east, west] = outs as [MachineState, MachineState, MachineState];
  front.items = { logs: 590 }; // room for 10 more: then its belt fills up and stops
  run(build, 90);
  expect(front.items.coal).toBe(10);
  expect(east.items).toEqual({ ferrite_ore: 20 });
  // Coal waits for its own output while that belt is only busy; once it is backed up to the start, coal overflows.
  const full = build.belts.at(sp.id, 1)!;
  expect(full.items.length).toBe(Math.floor(full.length / 0.75) + 1);
  expect(west.items).toEqual({ coal: 40 - 10 - full.items.length });
});

test("an output set to none gets nothing, the open ones share in turn; items no output takes stay in the source", () => {
  const shared = rig({ coal: 20 }, ["none", "any", "any"]);
  run(shared.build, 60);
  expect(shared.outs.map((o) => o.items.coal ?? 0)).toEqual([0, 10, 10]);
  // Only coal may pass: the storage never puts ferrite ore on the line, so it cannot jam the splitter.
  const picky = rig({ ferrite_ore: 5, coal: 5 }, ["coal", "none", "none"]);
  run(picky.build, 40);
  expect(picky.outs.map((o) => o.items)).toEqual([{ coal: 5 }, {}, {}]);
  expect([picky.src.items, picky.sp.items]).toEqual([{ ferrite_ore: 5 }, {}]);
});

test("filter ops from the network are checked: only ports 0..2 and known rules, only on a smart splitter", () => {
  const { build, p, sp, src } = rig({}, []);
  expect([routerOp(sp, "filter", 3, "coal", 0), routerOp(sp, "filter", 1, "lava", 0)]).toEqual([false, false]);
  expect([routerOp(sp, "filter", 0.5, "any", 0), routerOp(src, "filter", 0, "coal", 0)]).toEqual([false, false]);
  expect([sp.filters, src.filters]).toEqual([undefined, undefined]);
  build.handle(p, { t: "machine", id: sp.id, op: "filter", port: 2, rule: "none" });
  expect(sp.filters).toEqual(["any", "any", "none"]);
});
