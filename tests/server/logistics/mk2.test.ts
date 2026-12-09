import { expect, test } from "bun:test";
import type { BuildSystem } from "../../../src/server/machines/BuildSystem";
import type { ServerPlayer } from "../../../src/server/state/players";
import type { BeltTier } from "../../../src/shared/data/ports";
import { buildRig } from "../../support/buildRig";

/** Ticks at the server's rate (20 Hz). */
const run = (build: BuildSystem, seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 20); i++) build.tick(0.05);
};

/** Two storages 16 m apart on X (output of one facing the input of the other) and a belt of `tier` between them. */
function line(tier: BeltTier, inventory: ServerPlayer["inventory"] = { belt: 20, belt2: 20 }) {
  const rig = buildRig(inventory);
  const a = rig.build.machines.add("storage", -8, 0, 0, 30, null); // output (+X side) at (-5.61, 0)
  const b = rig.build.machines.add("storage", 8, 0, 0, 30, null); // input (-X side) at (5.61, 0)
  rig.build.handle(rig.p, { t: "belt", a: a.id, aPort: 1, b: b.id, bPort: 0, tier });
  const belt = [...rig.build.belts.all.values()][0]!;
  return { ...rig, a, b, belt };
}

test("a Mk2 belt is paid in belt2 and carries items at 3 m/s, twice as fast as a plain one (1.5 m/s)", () => {
  const plain = line(1);
  const mk2 = line(2);
  expect([plain.belt.tier, mk2.belt.tier]).toEqual([undefined, 2]);
  expect(mk2.p.inventory).toEqual({ belt: 20, belt2: 20 - mk2.belt.cost });
  expect(plain.p.inventory).toEqual({ belt: 20 - plain.belt.cost, belt2: 20 });
  for (const { belt } of [plain, mk2]) belt.items.push({ id: 1, item: "coal", d: 0 });
  run(plain.build, 2);
  run(mk2.build, 2);
  expect(plain.belt.items[0]?.d).toBeCloseTo(3, 6);
  expect(mk2.belt.items[0]?.d).toBeCloseTo(6, 6);
  // Full lines: once flowing, a plain belt delivers 2 items a second (1.5 m/s ÷ 0.75 m apart), a Mk2 4.
  const rates = [plain, mk2].map((r) => {
    r.belt.items.length = 0;
    r.a.items = { coal: 300 };
    run(r.build, 10);
    const before = r.b.items.coal ?? 0;
    run(r.build, 20);
    return ((r.b.items.coal ?? 0) - before) / 20;
  });
  expect(rates[0]).toBeCloseTo(2, 1);
  expect(rates[1]).toBeCloseTo(4, 1);
});

test("a plain belt is upgraded to Mk2 where it lies: its items keep riding, belt2 is paid and the belts come back", () => {
  const { build, p, belt, sent } = line(1, { belt: 20, belt2: 30 });
  const cost = belt.cost;
  belt.items.push({ id: 7, item: "coal", d: 4 }, { id: 8, item: "ferrite_ore", d: 1 });
  build.handle(p, { t: "upgradeBelt", belt: belt.id });
  expect(belt.tier).toBe(2);
  expect(belt.items.map((it) => [it.id, it.item, it.d])).toEqual([
    [7, "coal", 4],
    [8, "ferrite_ore", 1],
  ]);
  expect(p.inventory).toEqual({ belt: 20, belt2: 30 - cost });
  expect(sent.some((m) => m.t === "belts" && m.list[0]?.tier === 2)).toBe(true);
  // Once is enough; without belt2 it is refused and nothing changes.
  build.handle(p, { t: "upgradeBelt", belt: belt.id });
  expect(sent.at(-1)).toEqual({ t: "belted", ok: false, reason: "Esa cinta ya es Mk2" });
  const poor = line(1, { belt: 20 });
  poor.build.handle(poor.p, { t: "upgradeBelt", belt: poor.belt.id });
  expect([poor.belt.tier, poor.p.inventory.belt]).toEqual([undefined, 20 - poor.belt.cost]);
});

test("taking up a Mk2 belt, or a machine on one, gives belt2 back; its supports were paid and come back as plain belts", () => {
  const { build, p, belt, a } = line(2);
  belt.items.push({ id: 1, item: "coal", d: 2 });
  build.handle(p, { t: "unbelt", belt: belt.id });
  expect(p.inventory).toEqual({ belt: 20, belt2: 20, coal: 1 });
  // From the storage's output to a new support: the span in belt2, the support one plain belt.
  build.handle(p, { t: "beltSupport", from: a.id, fromPort: 1, x: 2, z: 0, tier: 2 });
  const span = [...build.belts.all.values()][0]!;
  expect([span.tier, p.inventory.belt, p.inventory.belt2]).toEqual([2, 19, 20 - span.cost]);
  p.state.x = -5; // within reach of the storage
  build.handle(p, { t: "machine", id: a.id, op: "dismantle" });
  expect([build.belts.all.size, p.inventory.belt, p.inventory.belt2, p.inventory.storage]).toEqual([0, 20, 20, 1]);
});
