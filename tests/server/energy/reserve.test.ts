import { expect, test } from "bun:test";
import { transferRoom } from "../../../src/client/holo/pages/tools/transferBatch";
import { accept } from "../../../src/server/belts/beltIo";
import { buildRig } from "../../support/buildRig";

test("manual and belt fuel share the enlarged hold, with no overflow or lost stock", () => {
  for (const [type, item, cap] of [
    ["generator", "coal", 200],
    ["turbine", "coal", 200],
    ["reactor", "fuel_rod", 100],
    ["fusion", "fusion_cell", 80],
    ["annihilator", "antimatter", 80],
  ] as const) {
    const { build, p } = buildRig({ [item]: cap + 10 });
    const m = build.machines.add(type, 0, 0, 0, 0, null);
    const fill = (count?: number) => build.handle(p, { t: "machine", id: m.id, op: "fuel", item, count });
    fill(50);
    expect(m.fuel[item]).toBe(50);
    expect(accept(m, item)).toBeTrue();
    expect(transferRoom("fuel", m, item, p.inventory)[1]).toBe(cap - 51);
    fill();
    expect(m.fuel[item]).toBe(cap);
    expect(accept(m, item)).toBeFalse();
    fill();
    expect(p.inventory[item]).toBe(11);
  }
});

test("wood and coal use one shared reserve, not 200 of each", () => {
  const { build, p } = buildRig({ logs: 120, coal: 130 });
  const m = build.machines.add("generator", 0, 0, 0, 0, null);
  for (const item of ["logs", "coal"] as const) build.handle(p, { t: "machine", id: m.id, op: "fuel", item });
  expect(m.fuel).toEqual({ logs: 120, coal: 80 });
  expect(p.inventory.coal).toBe(50);
});
