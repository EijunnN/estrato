import { expect, test } from "bun:test";
import type { MachineState } from "../../../src/shared/net/protocol";
import { networkStats } from "../../../src/shared/rules/network";
import { CABLE, checkWire, maxSpan } from "../../../src/shared/rules/wiring";
import { buildRig } from "../../support/buildRig";

const end = (id: number, type: MachineState["type"], x: number) => ({ id, type, x, z: 0 });
const lots = { cable: 99 };

test("two high-voltage towers span up to 120 m; poles and machines stay at 30 m", () => {
  expect([CABLE.TOWER_SPAN, CABLE.MAX_SPAN]).toEqual([120, 30]);
  const t1 = end(1, "power_tower", 0);
  expect(maxSpan(t1, end(2, "power_tower", 0))).toBe(120);
  expect(maxSpan(t1, end(2, "pole", 0))).toBe(30);
  expect(checkWire(t1, end(2, "power_tower", 110), [], lots)).toMatchObject({ ok: true, meters: 110, cost: 28 });
  expect(checkWire(t1, end(2, "power_tower", 120), [], lots)).toMatchObject({ ok: true });
  expect(checkWire(t1, end(2, "power_tower", 121), [], lots)).toMatchObject({
    ok: false,
    reason: "Demasiado lejos: 121 m (máx. 120 m)",
  });
  // A tower to a pole or a generator is an ordinary span.
  expect(checkWire(t1, end(2, "pole", 31), [], lots)).toMatchObject({
    ok: false,
    reason: expect.stringContaining("máx. 30 m"),
  });
  expect(checkWire(end(1, "pole", 0), end(2, "pole", 31), [], lots)).toMatchObject({ ok: false });
  expect(checkWire(end(1, "pole", 0), end(2, "pole", 30), [], lots)).toMatchObject({ ok: true });
  // Six cables per tower.
  const six = [2, 3, 4, 5, 6, 7].map((b, i) => ({ id: i + 1, a: 1, b, cost: 1 }));
  expect(checkWire(t1, end(9, "power_tower", 50), six.slice(0, 5), lots)).toMatchObject({ ok: true });
  expect(checkWire(t1, end(9, "power_tower", 50), six, lots)).toMatchObject({ ok: false });
});

test("standing by one tower, a player wires another 110 m away (a pole that far is out of reach)", () => {
  const { build, p, sent } = buildRig({ cable: 60 });
  const a = build.machines.add("power_tower", 0, 0, 0, 0, null);
  const b = build.machines.add("power_tower", 110, 0, 0, 0, null);
  const pole = build.machines.add("pole", 110, 20, 0, 0, null);
  p.state.x = 3;
  build.handle(p, { t: "wire", a: a.id, b: b.id });
  expect(sent.at(-1)).toMatchObject({ t: "wired", ok: true });
  expect(build.machines.cablesOf(a.id)).toHaveLength(1);
  expect(p.inventory.cable).toBe(60 - 28);
  build.handle(p, { t: "wire", a: a.id, b: pole.id });
  expect(sent.at(-1)).toMatchObject({ t: "wired", ok: false, reason: "Acércate más a las máquinas" });
});

test("a tower placed at the end of a span from another tower, paid with a tower kit", () => {
  const { build, p, sent } = buildRig({ cable: 60, power_tower: 1, pole: 1 });
  const a = build.machines.add("power_tower", 0, 0, 0, 0, null);
  p.state.x = 95;
  let placed = false;
  for (let z = -16; z <= 16 && !placed; z += 4) {
    build.handle(p, { t: "wirePole", from: a.id, x: 105, z, rot: 0, tower: true });
    placed = sent.at(-1)?.t === "wired" && (sent.at(-1) as { ok: boolean }).ok;
  }
  expect(placed).toBe(true);
  const tower = [...build.machines.all.values()].find((m) => m.id !== a.id);
  expect([tower?.type, p.inventory.power_tower ?? 0, p.inventory.pole]).toEqual(["power_tower", 0, 1]);
  // A pole that far from a tower is refused before anything is built.
  build.handle(p, { t: "wirePole", from: a.id, x: 100, z: 20, rot: 0 });
  expect(sent.at(-1)).toMatchObject({ ok: false });
  expect(p.inventory.pole).toBe(1);
});

test("towers carry power like poles: a generator feeds an extractor 200 m away through them", () => {
  const { build } = buildRig();
  const sim = build.machines;
  const gen = sim.add("generator", 0, 0, 0, 0, null);
  gen.fuel.coal = 50;
  const towers = [10, 120, 230].map((x) => sim.add("power_tower", x, 0, 0, 0, null));
  const ex = sim.add("extractor", 240, 0, 0, 0, 1, "coal");
  sim.addCable(gen.id, towers[0]!.id, 3);
  sim.addCable(towers[0]!.id, towers[1]!.id, 28);
  sim.addCable(towers[1]!.id, towers[2]!.id, 28);
  sim.addCable(towers[2]!.id, ex.id, 3);
  for (let i = 0; i < 40; i++) build.tick(0.05);
  expect([ex.working, towers.every((t) => t.powered && t.working)]).toEqual([true, true]);
  expect(networkStats([gen, ...towers, ex])).toMatchObject({ generators: 1, poles: 3, consumers: 1, demandKW: 90 });
});
