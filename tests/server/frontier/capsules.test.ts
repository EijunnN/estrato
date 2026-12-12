import { expect, test } from "bun:test";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { ALTS, altOffer } from "../../../src/shared/capsules/alts";
import { partsNeeded } from "../../../src/shared/capsules/capsule";
import { CAPSULES, CapsuleSites } from "../../../src/shared/capsules/sites";
import { WORLD } from "../../../src/shared/data/constants";
import { freshTech } from "../../../src/shared/data/tech";
import { cycleOf } from "../../../src/shared/rules/production";
import { BIOMES } from "../../../src/shared/world/biomes/biomeField";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { createRoom, testKey } from "../../support/roomHarness";
import { frontierRig } from "./rig";

test("10–14 capsules per seed, the same every time: far from the spawn, dry, off deposits, in all four biomes", () => {
  for (const seed of [1, 5, 42, 2026, 3504834741]) {
    const world = new WorldGen(seed);
    const { list } = new CapsuleSites(world);
    expect(new CapsuleSites(new WorldGen(seed)).list).toEqual(list);
    expect(list.length).toBeGreaterThanOrEqual(10);
    expect(list.length).toBeLessThanOrEqual(14);
    expect(new Set(list.map((c) => c.biome))).toEqual(new Set(BIOMES));
    expect(new Set(list.map((c) => c.kind))).toEqual(new Set(["parts", "power", "both"]));
    for (const c of list) {
      expect(Math.hypot(c.x, c.z)).toBeGreaterThan(140);
      expect(c.y).toBe(world.height(c.x, c.z));
      expect(c.y).toBeGreaterThan(WORLD.SEA_LEVEL);
      expect(world.nearDeposit(c.x, c.z, 8)).toBeFalsy();
      expect(world.biome.at(c.x, c.z)).toBe(c.biome);
      expect(c.kind === "parts" ? c.kw === 0 : c.kw >= 60 && c.kw <= 180).toBe(true);
      expect(Object.keys(c.parts).length > 0).toBe(c.kind !== "power");
      for (const o of list)
        if (o !== c) expect(Math.hypot(o.x - c.x, o.z - c.z)).toBeGreaterThanOrEqual(CAPSULES.SPACING);
    }
  }
  expect(new CapsuleSites(new WorldGen(1)).list).not.toEqual(new CapsuleSites(new WorldGen(2)).list);
});

test("at least seven alternative recipes, each a real cycle of its machine; a black box always offers the same three", () => {
  expect(ALTS.length).toBeGreaterThanOrEqual(7);
  for (const a of ALTS) expect(cycleOf({ type: a.machine, recipe: a.id })?.makes[0]).toBe(a.output);
  const names = ALTS.map((a) => a.id);
  for (const id of ["steel_refined", "circuit_titanium", "polymer_catalyzed", "power_cell_compact", "heavy_frame_cast"])
    expect(names).toContain(id);
  expect(names).toContain("quantum_cpu_optimized");
  expect(names).toContain("plutonium_rod");
  const offer = altOffer(5, 3, []);
  expect(offer.length).toBe(3);
  expect(altOffer(5, 3, [])).toEqual(offer);
  expect(altOffer(5, 3, [offer[0] as string])).not.toContain(offer[0]);
  expect(altOffer(5, 3, names)).toEqual([]);
});

test("co-op: two players hand over the parts between them; the box opens for all and one pick unlocks the recipe", () => {
  const rig = frontierRig();
  const site = rig.frontier.capsules.sites.list.find((c) => c.kind === "parts");
  if (!site) throw new Error("no parts capsule");
  const [[first, need], ...rest] = partsNeeded(site, { given: {} });
  const ana = rig.join("Ana", site.x + 3, site.z, { [first]: need - 2 });
  const leo = rig.join("Leo", site.x - 3, site.z, { [first]: 2, ...Object.fromEntries(rest) });
  const far = rig.join("Eva", 0, 0, { [first]: 99 });
  const say = (p: typeof ana, msg: object) => rig.frontier.handle(p, { id: site.id, ...msg } as never);
  const asm = rig.add("assembler", site.x + 6, site.z + 4);
  rig.build.handle(ana, { t: "machine", id: asm.id, op: "recipe", recipe: "circuit_titanium" });
  expect(asm.recipe).not.toBe("circuit_titanium");
  expect(rig.last("built")?.reason).toContain("ALT");

  say(far, { t: "capsule_give" });
  expect(rig.last("capsule_result")).toMatchObject({ ok: false });
  say(ana, { t: "capsule_give" });
  expect([ana.inventory[first], rig.last("capsules")?.list[0]?.open]).toEqual([0, false]);
  say(ana, { t: "capsule_give" });
  expect(rig.last("capsule_result")?.reason).toContain("No llevas");
  say(leo, { t: "capsule_give" });
  const open = rig.last("capsules")?.list[0];
  expect(open).toMatchObject({ id: site.id, open: true, pick: null });
  expect(open?.offer).toEqual(altOffer(rig.world.seed, site.id, []));
  expect(Object.values(leo.inventory).every((n) => n === 0)).toBe(true);

  say(ana, { t: "capsule_pick", recipe: "not_a_recipe" });
  expect(rig.last("capsule_result")).toMatchObject({ ok: false });
  const recipe = open?.offer[0] as string;
  say(leo, { t: "capsule_pick", recipe });
  expect(rig.last("alts")).toEqual({ t: "alts", list: [recipe], by: "Leo", recipe });
  say(ana, { t: "capsule_pick", recipe: open?.offer[1] });
  expect(rig.last("capsule_result")?.reason).toContain("ya eligió");
  expect([rig.frontier.capsules.allowed(recipe), rig.frontier.capsules.allowed(open?.offer[1] as string)]).toEqual([
    true,
    false,
  ]);
});

test("an unlocked alternative recipe really runs: Circuito de Titanio makes two circuits per cycle", () => {
  const rig = frontierRig();
  const ana = rig.join("Ana", 0, 0);
  const asm = rig.add("assembler", 3, 0);
  rig.feed(asm);
  rig.frontier.capsules.alts.add("circuit_titanium");
  rig.build.handle(ana, { t: "machine", id: asm.id, op: "recipe", recipe: "circuit_titanium" });
  expect(asm.recipe).toBe("circuit_titanium");
  asm.input = { titanium_ingot: 2, copper_ingot: 4 };
  rig.run(9);
  expect([asm.output.circuit, asm.input.titanium_ingot, asm.input.copper_ingot]).toEqual([4, 0, 0]);
  expect(frontierRig({ sandbox: true }).frontier.capsules.allowed("steel_refined")).toBe(true);
});

test("SQLite: an opened capsule, its pick and the colony's recipes survive a restart; a v23 room starts closed", () => {
  const db = new RoomStore(":memory:");
  const blank = { deposits: [], branches: [], felled: [], machines: [], cables: [], next: { machine: 1, cable: 1 } };
  db.save("wreck", {
    v: 23,
    ...blank,
    tech: freshTech(),
    players: { [testKey("Ana")]: { steel_beam: 40, circuit: 40 } },
  });
  const r = createRoom("wreck", db, { sandbox: false });
  const world = new WorldGen(r.room.seed);
  const site = new CapsuleSites(world).list.find((c) => c.kind === "parts");
  if (!site) throw new Error("no parts capsule");
  const a = r.join("Ana");
  expect([a.last("welcome")?.capsules, a.last("welcome")?.alts]).toEqual([[], []]);
  db.save("wreck", { ...db.load("wreck")!, players: { [testKey("Ana")]: { ...site.parts } } });
  r.room.dispose();
  const r2 = createRoom("wreck", db, { sandbox: false });
  const a2 = r2.join("Ana");
  const b2 = r2.join("Leo");
  r2.moveTo(a2, world, site.x + 2, site.z);
  r2.send(a2, { t: "capsule_give", id: site.id });
  const offer = b2.last("capsules")?.list[0]?.offer ?? [];
  expect(offer.length).toBe(3);
  r2.send(a2, { t: "capsule_pick", id: site.id, recipe: offer[1] });
  expect(b2.last("alts")?.list).toEqual([offer[1] as string]);
  r2.room.save();
  r2.room.dispose();
  expect(db.load("wreck")).toMatchObject({
    v: 24,
    alts: [offer[1]],
    capsules: [{ id: site.id, open: true, pick: offer[1] }],
  });
  const r3 = createRoom("wreck", db, { sandbox: false });
  const w = r3.join("Leo").last("welcome");
  expect([w?.alts, w?.capsules?.[0]?.pick, w?.capsules?.[0]?.open]).toEqual([[offer[1] as string], offer[1], true]);
  r3.room.dispose();
  db.close();
});
