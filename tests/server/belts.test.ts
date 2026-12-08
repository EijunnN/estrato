import { expect, test } from "bun:test";
import type { BuildSystem } from "../../src/server/machines/BuildSystem";
import { INVENTORY_CAP } from "../../src/server/state/Inventories";
import type { ServerPlayer } from "../../src/server/state/players";
import { MACHINES } from "../../src/shared/data/machines";
import { BELT } from "../../src/shared/rules/belts";
import { WorldGen } from "../../src/shared/world/worldgen";
import { buildRig } from "../support/buildRig";

/** Run the room's build simulation for `seconds`. */
const run = (build: BuildSystem, seconds: number) => {
  for (let t = 0; t < seconds; t += 0.1) build.tick(0.1);
};
const lay = (build: BuildSystem, p: ServerPlayer, a: number, aPort: number, b: number, bPort: number) =>
  build.handle(p, { t: "belt", a, aPort, b, bPort });

test("extractor → belt → smelter → belt → storage makes and stores ingots on its own", () => {
  const { build, p, sent } = buildRig({ belt: 40 });
  const m = build.machines;
  const ex = m.add("extractor", 0, 0, 0, 30, null);
  ex.stored = 30;
  const sm = m.add("smelter", 12, 0, 0, 30, null);
  const st = m.add("storage", 24, 0, 0, 30, null);
  const gen = m.add("generator", 12, -12, 0, 30, null);
  gen.fuel.logs = 10;
  m.addCable(gen.id, sm.id, 3);
  lay(build, p, sm.id, 0, ex.id, 0); // input first: the server puts it the right way round
  lay(build, p, sm.id, 1, st.id, 0);
  expect(sent.filter((s) => s.t === "belted").map((s) => s.t === "belted" && s.ok)).toEqual([true, true]);
  const [first, second] = [...build.belts.all.values()];
  expect([first?.from, first?.to, second?.from, second?.to]).toEqual([ex.id, sm.id, sm.id, st.id]);
  expect(p.inventory.belt).toBe(40 - (first?.cost ?? 0) - (second?.cost ?? 0));
  run(build, 60);
  expect(st.items.ferrite_ingot ?? 0).toBeGreaterThan(15);
  expect(ex.stored).toBeLessThan(10);
  expect(sent.some((s) => s.t === "belts" && s.list.some((b) => b.items.length > 0))).toBe(true);
});

test("storage → belt → generator feeds it fuel, and only fuel", () => {
  const { build, p } = buildRig({ belt: 20 });
  const st = build.machines.add("storage", 0, 20, 0, 30, null);
  st.items = { ferrite_ore: 10, logs: 5 };
  const gen = build.machines.add("generator", 12, 20, -Math.PI / 2, 30, null); // intake facing the storage
  lay(build, p, st.id, 1, gen.id, 0);
  run(build, 30);
  expect(gen.fuel).toEqual({ logs: 5 });
  expect(st.items).toEqual({ ferrite_ore: 10 });
});

test("a support placed on the ground carries a line on, and chains the next belt", () => {
  const { build, p, sent } = buildRig({ belt: 30 });
  const ex = build.machines.add("extractor", 0, 0, 0, 30, null);
  ex.stored = 20;
  const sm = build.machines.add("smelter", 16, 0, 0, 30, null);
  build.handle(p, { t: "beltSupport", from: ex.id, fromPort: 0, x: 8, z: 0 });
  const placed = sent.findLast((s) => s.t === "belted");
  const support = [...build.machines.all.values()].find((m) => m.type === "support");
  expect(placed).toMatchObject({ ok: true, end: support?.id });
  lay(build, p, support?.id ?? -1, 1, sm.id, 0);
  run(build, 20);
  expect(sm.input.ferrite_ore ?? 0).toBeGreaterThan(5); // unpowered: the ore waits in the smelter
  const spent = [...build.belts.all.values()].reduce((n, b) => n + b.cost, 0);
  expect(p.inventory.belt).toBe(30 - spent - 1);
});

test("a belt into a full machine jams cleanly and moves again once there is room", () => {
  const { build, p } = buildRig({ belt: 20 });
  const ex = build.machines.add("extractor", 0, 0, 0, 30, null);
  ex.stored = 60;
  const st = build.machines.add("storage", 12, 0, 0, 30, null);
  st.items = { logs: MACHINES.storage.capacity - 2 };
  lay(build, p, ex.id, 0, st.id, 0);
  run(build, 30);
  const belt = [...build.belts.all.values()][0];
  const items = belt?.items ?? [];
  expect(st.items.ferrite_ore).toBe(2);
  expect(items[0]?.d).toBeCloseTo(belt?.length ?? 0, 5);
  expect(items.length).toBe(Math.floor((belt?.length ?? 0) / BELT.ITEM_SPACING) + 1);
  for (let i = 1; i < items.length; i++)
    expect((items[i - 1]?.d ?? 0) - (items[i]?.d ?? 0)).toBeGreaterThanOrEqual(BELT.ITEM_SPACING - 1e-6);
  p.state.x = 12;
  build.handle(p, { t: "machine", id: st.id, op: "withdraw", item: "logs", count: 20 });
  run(build, 10);
  expect(st.items.ferrite_ore).toBeGreaterThan(12);
});

test("taking up a belt returns its belt items and what rides it, unless they do not fit", () => {
  const { build, p, sent } = buildRig({ belt: 30, ferrite_ore: INVENTORY_CAP - 1 });
  const ex = build.machines.add("extractor", 0, 0, 0, 30, null);
  ex.stored = 20;
  const sm = build.machines.add("smelter", 16, 0, 0, 30, null);
  build.handle(p, { t: "beltSupport", from: ex.id, fromPort: 0, x: 8, z: 0 });
  const support = [...build.machines.all.values()].find((m) => m.type === "support");
  lay(build, p, support?.id ?? -1, 1, sm.id, 0);
  run(build, 3);
  const [first] = [...build.belts.all.values()];
  build.handle(p, { t: "unbelt", belt: first?.id ?? -1 });
  expect(sent.at(-1)).toMatchObject({ t: "belted", ok: false });
  expect(build.belts.all.size).toBe(2);
  p.inventory.ferrite_ore = 0;
  const riding = first?.items.length ?? 0;
  const belts = p.inventory.belt ?? 0;
  build.handle(p, { t: "unbelt", belt: first?.id ?? -1 });
  expect(p.inventory.ferrite_ore).toBe(riding);
  expect(p.inventory.belt).toBe(belts + (first?.cost ?? 0));
  // Dismantling the smelter takes its belt too, and the support left bare goes back as a belt.
  const second = [...build.belts.all.values()][0];
  const before = p.inventory.belt ?? 0;
  p.state.x = 16;
  build.handle(p, { t: "machine", id: sm.id, op: "dismantle" });
  expect(build.belts.all.size).toBe(0);
  expect(build.machines.all.has(support?.id ?? -1)).toBe(false);
  expect(p.inventory.belt).toBe(before + (second?.cost ?? 0) + 1);
  expect(sent).toContainEqual({ t: "unmachine", id: support?.id ?? -1 });
});

test("an extractor built on a coal deposit drills coal: E, belt and dismantle all hand out coal", () => {
  const { build, p } = buildRig({ extractor: 1 });
  const d = new WorldGen(5).depositsNear(0, 0, 320).find((n) => n.type === "coal");
  if (!d) throw new Error("WorldGen(5) has coal near spawn");
  p.state.x = d.x + 4;
  p.state.z = d.z;
  build.handle(p, { t: "build", item: "extractor", x: d.x, z: d.z, rot: 0 });
  const ex = [...build.machines.all.values()].find((m) => m.type === "extractor");
  expect([ex?.node, ex?.ore]).toEqual([d.id, "coal"]);
  if (!ex) return;
  ex.stored = 12.6;
  build.handle(p, { t: "machine", id: ex.id, op: "take" });
  expect(p.inventory.coal).toBe(12);
  ex.stored = 5;
  build.handle(p, { t: "machine", id: ex.id, op: "dismantle" });
  expect(p.inventory).toMatchObject({ coal: 17, extractor: 1 });
});

test("extractor (coal) → belt → generator keeps the generator fed on its own", () => {
  const { build, p } = buildRig({ belt: 20 });
  const ex = build.machines.add("extractor", 0, 20, 0, 30, null, "coal");
  ex.stored = 20;
  const gen = build.machines.add("generator", 12, 20, -Math.PI / 2, 30, null); // intake facing the extractor
  lay(build, p, ex.id, 0, gen.id, 0);
  expect(build.belts.all.size).toBe(1);
  run(build, 30);
  expect(gen.fuel.coal ?? 0).toBeGreaterThanOrEqual(15);
  expect(gen.fuel.ferrite_ore).toBeUndefined();
  expect(ex.stored).toBeLessThan(5);
});

test("coal carried to a smelter rides the line through supports and queues at its mouth, never going in", () => {
  const { build, p } = buildRig({ belt: 40 });
  const m = build.machines;
  const ex = m.add("extractor", 0, 0, 0, 30, null, "coal");
  ex.stored = 30;
  const sm = m.add("smelter", 16, 0, 0, 30, null);
  build.handle(p, { t: "beltSupport", from: ex.id, fromPort: 0, x: 8, z: 0 });
  const sup = [...m.all.values()].find((x) => x.type === "support");
  lay(build, p, sup?.id ?? -1, 1, sm.id, 0);
  expect(build.belts.all.size).toBe(2);
  run(build, 40);
  const riding = [...build.belts.all.values()].flatMap((b) => b.items.map((i) => i.item));
  expect(riding.length).toBeGreaterThan(10);
  expect(new Set(riding)).toEqual(new Set(["coal"]));
  expect(sm.input).toEqual({});
  expect(ex.stored).toBeLessThan(30 - riding.length + 1);
});
