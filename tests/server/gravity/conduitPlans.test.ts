import { expect, test } from "bun:test";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import type { Blueprint } from "../../../src/shared/blueprints/blueprint";
import { decodeBlueprint, encodeBlueprint, isBlueprint } from "../../../src/shared/blueprints/codec";
import { blueprintCost } from "../../../src/shared/blueprints/transform";
import { freshTech } from "../../../src/shared/data/tech";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { buildRig } from "../../support/buildRig";
import { createRoom, testKey } from "../../support/roomHarness";
import { block } from "../blueprints/module";

/** The forge blueprint with its second belt (splitter → storage) as a conduit. */
const plan: Blueprint = { ...block, id: "forge-g", belts: [block.belts[0]!, { ...block.belts[1]!, tier: 3 }] };

test("a blueprint keeps a conduit through its code, its cost, a stamp and the save", () => {
  const back = decodeBlueprint(encodeBlueprint(plan));
  expect(back).toEqual({ ok: true, bp: plan });
  expect(plan.belts.map((b) => b.tier)).toEqual([1, 3]);
  for (const tier of [0, 7, "3", undefined])
    expect(isBlueprint({ ...plan, belts: [{ ...plan.belts[1], tier }] })).toBe(false);
  const cost = blueprintCost(plan);
  expect([cost.grav_conduit, cost.belt2]).toEqual([blueprintCost(block).belt2, undefined]);

  const db = new RoomStore(":memory:");
  db.save("conduit-plan", {
    ...{ v: 22, deposits: [], branches: [], felled: [], cables: [], machines: [] },
    ...{ players: { [testKey("Ana")]: cost }, tech: freshTech(true), next: { machine: 1, cable: 1 } },
  });
  const r = createRoom("conduit-plan", db, { sandbox: false });
  const a = r.join("Ana");
  r.moveTo(a, new WorldGen(r.room.seed), -48, 8);
  r.send(a, { t: "bp_save", bp: plan });
  r.room.dispose();
  r.send(a, { t: "bp_stamp", id: plan.id, x: -48, y: 1.5, z: 8, rot: 0 });
  expect(a.last("bp_result")).toMatchObject({ ok: true });
  expect(a.last("belts")?.list.map((l) => l.tier)).toEqual([undefined, 3]);
  expect(a.inventory().grav_conduit).toBe(0);
  r.room.save();
  const saved = db.load("conduit-plan")!;
  db.close();
  expect(saved.belts?.map((b) => b.tier)).toEqual([undefined, 3]);
  expect(saved.blueprints?.[0]?.belts.map((b) => b.tier)).toEqual([1, 3]);
});

test("a splitter set into a conduit leaves two conduits, cargo and all, and settles the difference in conduits", () => {
  const { build, p, sent } = buildRig({ splitter: 1, grav_conduit: 10 });
  build.structures.insert({ id: 1, type: "foundation", x: 0, y: 3, z: 0, rot: 0 });
  const [a, b] = [-8, 8].map((x) => build.machines.add("storage", x, 0, 0, 30, null));
  a!.y = b!.y = 3;
  const { id } = build.belts.add({ from: a!.id, to: b!.id, fromPort: 1, toPort: 0 }, 11.22, 6, 3, "straight");
  build.belts.all.get(id)?.items.push({ id: 31, item: "coal", d: 9 }, { id: 32, item: "coal", d: 3 });
  build.handle(p, { t: "build_inline", type: "splitter", beltId: id, at: 0.5 });
  expect(sent.at(-1)).toMatchObject({ ok: true });
  const links = [...build.belts.all.values()];
  expect(links.map((l) => [l.tier, l.items.map((i) => i.id)])).toEqual([
    [3, [32]],
    [3, [31]],
  ]);
  expect(p.inventory.grav_conduit).toBe(10 + 6 - links[0]!.cost - links[1]!.cost);
});
