import { expect, test } from "bun:test";
import { INVENTORY_CAP } from "../../../src/server/state/Inventories";
import type { ServerPlayer } from "../../../src/server/state/players";
import { ASSEMBLING } from "../../../src/shared/data/production/assembling";
import type { Inventory, MachineState } from "../../../src/shared/net/protocol";
import { buildRig } from "../../support/buildRig";

const sum = (inv: Inventory) => Object.values(inv).reduce((n, v) => n + (v ?? 0), 0);

/** A rig with one machine of `type` next to the player, and a `use` that sends one op with an optional count. */
function rig(type: MachineState["type"], inventory: Inventory = {}) {
  const { build, p, sent } = buildRig(inventory);
  const m = build.machines.add(type, 1, 0, 0, 30, null);
  const use = (op: string, item?: string, count?: unknown) =>
    build.handle(p, { t: "machine", id: m.id, op, item, count } as never);
  return { m, p, use, sent };
}

/** 1, 10, half and all, in that order, out of `n`: what each step should move. */
const steps = (n: number) => {
  const half = Math.floor((n - 11) / 2);
  return [
    [1, 1],
    [10, 10],
    [half, half],
    [undefined, n - 11 - half],
  ] as const;
};

test("an extractor gives up 1, 10, half and then all of its ore, never more than it holds", () => {
  const { m, p, use } = rig("extractor");
  m.ore = "ferrite_ore";
  m.stored = 51.6;
  for (const [count, moved] of steps(51)) {
    const before = p.inventory.ferrite_ore ?? 0;
    use("take", undefined, count);
    expect((p.inventory.ferrite_ore ?? 0) - before).toBe(moved);
  }
  expect(p.inventory.ferrite_ore).toBe(51);
  expect(m.stored).toBeCloseTo(0.6, 6); // the part-made unit stays
});

test("collecting from a maker takes up to `count` across everything it made, and nothing is lost or doubled", () => {
  const { m, p, use } = rig("assembler");
  m.output = { steel_beam: 3, circuit: 5 };
  use("take", undefined, 4);
  expect(sum(m.output) + sum(p.inventory)).toBe(8);
  expect(sum(p.inventory)).toBe(4);
  use("take", undefined, 10);
  expect([m.output, p.inventory]).toEqual([{}, { steel_beam: 3, circuit: 5 }]);
  // A pack nearly full takes what fits and leaves the rest.
  const full = rig("smelter", { ferrite_ingot: INVENTORY_CAP - 2 });
  full.m.output = { ferrite_ingot: 30 };
  full.use("take", undefined, 10);
  expect([full.m.output.ferrite_ingot, full.p.inventory.ferrite_ingot]).toEqual([28, INVENTORY_CAP]);
});

test("fuel, ore and ingredients load by the lot, up to the machine's room; no count fills it", () => {
  const gen = rig("generator", { logs: 100 });
  gen.m.fuel.logs = 160;
  for (const [count, moved] of [
    [1, 1],
    [10, 10],
    [50, 29], // 200 at most: 29 left of room
  ] as const) {
    const before = gen.m.fuel.logs ?? 0;
    gen.use("fuel", "logs", count);
    expect((gen.m.fuel.logs ?? 0) - before).toBe(moved);
  }
  expect([gen.m.fuel.logs, gen.p.inventory.logs]).toEqual([200, 60]);

  const sm = rig("smelter", { ferrite_ore: 70 });
  sm.use("load", "ferrite_ore", 10);
  sm.use("load", "ferrite_ore", 35); // half of 70
  expect([sm.m.input.ferrite_ore, sm.p.inventory.ferrite_ore]).toEqual([45, 25]);
  sm.use("load", "ferrite_ore");
  expect([sm.m.input.ferrite_ore, sm.p.inventory.ferrite_ore]).toEqual([60, 10]);

  const recipe = ASSEMBLING[0]!;
  const item = recipe.inputs[0].item;
  const asm = rig("assembler", { [item]: 80 });
  asm.m.recipe = recipe.id;
  asm.use("load", item, 1);
  asm.use("load", item, 10);
  expect([asm.m.input[item], asm.p.inventory[item]]).toEqual([11, 69]);
  asm.use("load", item);
  expect([asm.m.input[item], asm.p.inventory[item]]).toEqual([60, 20]);
});

test("store and withdraw by the lot keep the total; a count from the network that is not a positive whole means all", () => {
  const { m, p, use } = rig("storage", { logs: 120 });
  use("store", "logs", 1);
  use("store", "logs", 10);
  use("store", "logs", 54); // half of the 109 left
  expect([m.items.logs, p.inventory.logs]).toEqual([65, 55]);
  use("withdraw", "logs", 10);
  use("withdraw", "logs", 27);
  expect([m.items.logs, p.inventory.logs]).toEqual([28, 92]);
  for (const odd of [0, -5, 2.5, "10", null]) {
    const at = (who: ServerPlayer) => who.inventory.logs ?? 0;
    const before = at(p);
    use("withdraw", "logs", odd);
    if (before < 120) expect(at(p)).toBe(120);
    expect((m.items.logs ?? 0) + at(p)).toBe(120);
  }
});
