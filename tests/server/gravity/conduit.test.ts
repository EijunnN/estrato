import { expect, test } from "bun:test";
import { BeltSim } from "../../../src/server/belts/BeltSim";
import type { BuildSystem } from "../../../src/server/machines/BuildSystem";
import { MachineSim } from "../../../src/server/machines/MachineSim";
import type { ServerPlayer } from "../../../src/server/state/players";
import { removal } from "../../../src/shared/build/dismantle";
import { BELT_ITEM, type BeltTier, beltTier, tierOf } from "../../../src/shared/data/ports";
import type { BeltState } from "../../../src/shared/net/protocol";
import { BELT, beltSpeed, flowSpeed } from "../../../src/shared/rules/belts";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { buildRig } from "../../support/buildRig";

/** Ticks at the server's rate (20 Hz). */
const run = (build: BuildSystem, seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 20); i++) build.tick(0.05);
};
const STOCK = { belt: 20, belt2: 20, grav_conduit: 20 };

/** Two storages 16 m apart on X (output of one facing the input of the other) and a belt of `tier` between them. */
function line(tier: BeltTier, inventory: ServerPlayer["inventory"] = { ...STOCK }) {
  const rig = buildRig(inventory);
  const a = rig.build.machines.add("storage", -8, 0, 0, 30, null);
  const b = rig.build.machines.add("storage", 8, 0, 0, 30, null);
  rig.build.handle(rig.p, { t: "belt", a: a.id, aPort: 1, b: b.id, bPort: 0, tier });
  const belt = [...rig.build.belts.all.values()][0];
  return { ...rig, a, b, belt: belt as BeltState };
}

test("a conduit is laid with conduit items (its support with a plain belt) and gives them back when taken up", () => {
  const { build, p, belt, a, sent } = line(3);
  expect([belt.tier, BELT_ITEM[3], tierOf("grav_conduit")]).toEqual([3, "grav_conduit", 3]);
  expect(p.inventory).toEqual({ ...STOCK, grav_conduit: 20 - belt.cost });
  expect(sent.some((m) => m.t === "belts" && m.list[0]?.tier === 3)).toBe(true);
  // What a mass dismantle (shared rules) gives back for it, then taking it up by hand with an item riding it.
  const none = new Map<number, never>();
  const site = {
    machine: build.machines.all,
    belt: build.belts.all,
    structure: none,
    cable: none,
    pipe: none,
    rail: none,
  };
  expect(removal(site, [{ kind: "belt", id: belt.id }], new WorldGen(5)).refund).toEqual({ grav_conduit: belt.cost });
  belt.items.push({ id: 1, item: "coal", d: 2 });
  build.handle(p, { t: "unbelt", belt: belt.id });
  expect(p.inventory).toEqual({ ...STOCK, coal: 1 });
  // To a new support: the span in conduits, the support one plain belt; dismantling the machine returns both.
  build.handle(p, { t: "beltSupport", from: a.id, fromPort: 1, x: 2, z: 0, tier: 3 });
  const span = [...build.belts.all.values()][0]!;
  expect([span.tier, p.inventory.belt, p.inventory.grav_conduit]).toEqual([3, 19, 20 - span.cost]);
  p.state.x = -5;
  build.handle(p, { t: "machine", id: a.id, op: "dismantle" });
  expect([build.belts.all.size, p.inventory.belt, p.inventory.grav_conduit]).toEqual([0, 20, 20]);
  // Without enough conduits nothing is laid, and the refusal counts them.
  const poor = line(3, { belt: 20, grav_conduit: 2 });
  expect(poor.belt).toBeUndefined();
  expect(poor.sent.at(-1)).toMatchObject({ t: "belted", ok: false, reason: "Necesitas 6 conductos (tienes 2)" });
});

for (const from of [1, 2] as const)
  test(`a ${BELT_ITEM[from]} is upgraded to a conduit where it lies: its items keep riding and its material comes back`, () => {
    const { build, p, belt, sent } = line(from);
    const cost = belt.cost;
    belt.items.push({ id: 7, item: "coal", d: 4 }, { id: 8, item: "ferrite_ore", d: 1 });
    build.handle(p, { t: "upgradeBelt", belt: belt.id, tier: 3 });
    expect(belt.tier).toBe(3);
    expect(belt.items.map((it) => [it.id, it.item, it.d])).toEqual([
      [7, "coal", 4],
      [8, "ferrite_ore", 1],
    ]);
    expect(p.inventory).toEqual({ ...STOCK, grav_conduit: 20 - cost }); // the old kind paid at laying came back
    expect(sent.some((m) => m.t === "belts" && m.list[0]?.tier === 3)).toBe(true);
    // A conduit is the top: neither kind of upgrade touches it again.
    for (const tier of [undefined, 2, 3] as const) {
      build.handle(p, { t: "upgradeBelt", belt: belt.id, tier });
      expect(sent.at(-1)).toEqual({ t: "belted", ok: false, reason: "Ese tramo ya es un conducto" });
    }
    expect([belt.tier, p.inventory.grav_conduit]).toEqual([3, 20 - cost]);
  });

test("upgrades without a tier still make a Mk2; too few conduits, or an unknown tier, change nothing", () => {
  const { build, p, belt, sent } = line(1, { belt: 20, belt2: 20, grav_conduit: 3 });
  const cost = belt.cost;
  build.handle(p, { t: "upgradeBelt", belt: belt.id, tier: 3 });
  expect(sent.at(-1)).toEqual({ t: "belted", ok: false, reason: `Necesitas ${cost} conductos (tienes 3)` });
  build.handle(p, { t: "upgradeBelt", belt: belt.id, tier: 9 as BeltTier });
  expect(sent.at(-1)).toMatchObject({ t: "belted", ok: false });
  expect([belt.tier, p.inventory.belt, p.inventory.grav_conduit]).toEqual([undefined, 20 - cost, 3]);
  build.handle(p, { t: "upgradeBelt", belt: belt.id });
  expect([belt.tier, p.inventory]).toEqual([2, { belt: 20, belt2: 20 - cost, grav_conduit: 3 }]);
});

test("flowSpeed: 1.5, 3 and 6 m/s by tier; a slow conduit crawls like a plain belt; slow means nothing on a belt", () => {
  expect([1, 2, 3].map((t) => beltSpeed(t as BeltTier))).toEqual([1.5, 3, 6]);
  expect([flowSpeed({}), flowSpeed({ tier: 1 }), flowSpeed({ tier: 2 }), flowSpeed({ tier: 3 })]).toEqual(
    [1.5, 3, 6].flatMap((v, i) => (i ? [v] : [v, v])),
  );
  expect(flowSpeed({ tier: 3, slow: true })).toBe(BELT.SPEED);
  expect([flowSpeed({ tier: 2, slow: true }), flowSpeed({ slow: true })]).toEqual([3, 1.5]);
  expect(flowSpeed({ tier: 7 as BeltTier })).toBe(1.5);
});

test("a powered conduit carries 8 items a second, twice a Mk2; a slow one 2, like a plain belt", () => {
  const rate = (tier: BeltTier, slow = false) => {
    const r = line(tier);
    if (slow) r.belt.slow = true;
    r.a.items = { coal: 300 };
    run(r.build, slow ? 10 : 5); // until the line is full
    const before = r.b.items.coal ?? 0;
    run(r.build, 10);
    return ((r.b.items.coal ?? 0) - before) / 10;
  };
  expect(rate(2)).toBeCloseTo(4, 1);
  expect(rate(3)).toBeCloseTo(8, 1);
  expect(rate(3, true)).toBeCloseTo(2, 1);
  // Through a support the flow holds: neither end of a span loses room to the 20 Hz tick.
  const far = line(3);
  far.build.handle(far.p, { t: "unbelt", belt: far.belt.id });
  far.build.handle(far.p, { t: "beltSupport", from: far.a.id, fromPort: 1, x: 0, z: 0, tier: 3 });
  const support = [...far.build.machines.all.values()].find((m) => m.type === "support")!;
  far.build.handle(far.p, { t: "belt", a: support.id, aPort: 1, b: far.b.id, bPort: 0, tier: 3 });
  expect([...far.build.belts.all.values()].map((b) => b.tier)).toEqual([3, 3]);
  far.a.items = { coal: 300 };
  run(far.build, 5);
  const before = far.b.items.coal ?? 0;
  run(far.build, 10);
  expect(((far.b.items.coal ?? 0) - before) / 10).toBeCloseTo(8, 1);
  // One item alone: 6 m in a second.
  const { build, belt } = line(3);
  belt.items.push({ id: 1, item: "coal", d: 0 });
  run(build, 1);
  expect(belt.items[0]?.d).toBeCloseTo(6, 6);
});

test("old saves and unknown tiers: 1 and 2 load unchanged, 3 is kept, anything else is a plain belt", () => {
  expect([undefined, null, 0, 1, 2, 3, 4, "3", 2.5].map(beltTier)).toEqual([1, 1, 1, 1, 2, 3, 1, 1, 1]);
  const belts = new BeltSim(new MachineSim());
  const saved = [undefined, 1, 2, 3, 7, "3"].map((tier, i) => ({
    ...{ id: i + 1, from: 1, fromPort: 1, to: 2, toPort: 0, length: 8, cost: 4 },
    ...{ items: [{ id: i + 1, item: "coal" as const, d: 1 }], ...(tier === undefined ? {} : { tier }) },
  }));
  belts.load(JSON.parse(JSON.stringify(saved)) as BeltState[], 1);
  expect(belts.list().map((b) => b.tier)).toEqual([undefined, undefined, 2, 3, undefined, undefined]);
  expect(belts.list().map((b) => "tier" in b)).toEqual([false, false, true, true, false, false]);
  expect(belts.list().every((b) => b.items.length === 1 && b.cost === 4)).toBe(true);
  // A message naming a tier that does not exist lays (and charges) a plain belt.
  const { belt, p } = line(9 as BeltTier);
  expect([belt.tier, p.inventory]).toEqual([undefined, { ...STOCK, belt: 20 - belt.cost }]);
});
