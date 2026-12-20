import { expect, test } from "bun:test";
import { MachineSim } from "../../../src/server/machines/MachineSim";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { MACHINES, type MachineType } from "../../../src/shared/data/machines";
import { geothermalKW } from "../../../src/shared/grid/electric";
import { coverage, networkStats } from "../../../src/shared/rules/network";
import { checkWire, maxSpan } from "../../../src/shared/rules/wiring";
import { buildRig } from "../../support/buildRig";
import { createRoom } from "../../support/roomHarness";

function setup() {
  const { build, p } = buildRig();
  const sim = build.machines;
  const add = (type: MachineType) => sim.add(type, 0, 0, 0, 0, null);
  const gen = add("generator"),
    room = add("control_room"),
    hub = add("substation");
  gen.fuel.coal = 30;
  sim.addCable(gen.id, hub.id, 1);
  sim.addCable(hub.id, room.id, 1);
  const set = (port: number, count: number) =>
    build.handle(p, { t: "machine", op: "gridPriority", id: room.id, port, count });
  function branch(type: MachineType, rank: number) {
    const b = add("breaker"),
      m = add(type);
    sim.addCable(b.id, hub.id, 1);
    sim.addCable(m.id, b.id, 1);
    set(b.id, rank);
    return { b, m };
  }
  return { sim, add, room, hub, p, branch, set, gen };
}
test("a 240 kW supply protects the pump and two extractors, sheds P5, then restores it", () => {
  const { branch, sim, hub, room, gen } = setup();
  const pump = branch("pump", 1),
    first = branch("extractor", 2),
    second = branch("extractor", 3),
    last = branch("extractor", 5);
  sim.tick(1);
  expect(pump.m.water).toBe(2);
  expect(first.m.stored).toBe(0.5);
  expect(second.m.stored).toBe(0.5);
  expect(last.m.stored).toBe(0);
  expect(last.b.shed).toBeTrue();
  expect(last.m.powered).toBeFalse();
  expect(room.meter).toEqual({ kw: 240, requested: 315, branches: 4, cut: 1 });
  expect(gen.load).toBeCloseTo(225 / 240);
  const stats = networkStats(sim.networkOf(hub.id));
  expect(stats.demandKW).toBe(315);
  expect(coverage(stats)).toBe(1);
  first.m.standby = true;
  sim.tick(1);
  expect(last.m.stored).toBe(0.5);
  expect(last.b.shed).toBeFalse();
  expect(room.meter?.cut).toBe(0);
});
test("remote commands must come from the connected room, in reach, at priorities 1 through 5", () => {
  const { add, branch, p, set, sim, hub } = setup();
  const isolated = add("breaker"),
    a = branch("extractor", 2);
  set(isolated.id, 5);
  expect(isolated.gridPriority).toBe(3);
  for (const rank of [0, 6, NaN, 2.1]) set(a.b.id, rank);
  expect(a.b.gridPriority).toBe(2);
  p.state.x = 100;
  set(a.b.id, 4);
  expect(a.b.gridPriority).toBe(2);
  p.state.x = 0;
  set(a.b.id, 4);
  sim.tick(0.05);
  expect(a.m.sector).toBe(4);
  const bypass = sim.addCable(hub.id, a.m.id, 1);
  sim.tick(0.05);
  expect(a.m.sector).toBe(1);
  sim.removeCable(bypass.id);
  sim.tick(0.05);
  expect(a.m.sector).toBe(4);
});
test("legacy consumers and the highest remaining priority share an insufficient supply", () => {
  for (const managed of [true, false]) {
    const { sim, add, hub, branch } = setup();
    for (let i = 0; i < 4; i++) {
      if (managed) branch("extractor", 4);
      else sim.addCable(hub.id, add("extractor").id, 1);
    }
    sim.tick(1);
    for (const m of sim.all.values()) if (m.type === "extractor") expect(m.stored).toBeCloseTo(1 / 3);
  }
});
test("geothermal generation ignores day, preserves energy and respects mixed battery limits", () => {
  const sim = new MachineSim(() => 0);
  const add = (type: MachineType) => sim.add(type, 0, 0, 0, 0, null);
  const g = add("geothermal"),
    bank = add("battery_bank"),
    small = add("battery");
  sim.addCable(g.id, small.id, 1);
  sim.addCable(g.id, bank.id, 1);
  sim.tick(1);
  expect(g.flow).toBe(geothermalKW(0, 0));
  expect(g.flow).toBeGreaterThan(0);
  expect((small.charge! + bank.charge!) * 1000).toBeCloseTo(g.flow!);
  expect(networkStats(sim.networkOf(g.id)).storeMJ).toBe(1260);
  bank.charge = 1199.99;
  small.charge = 60;
  sim.tick(1);
  expect(bank.charge).toBe(1200);
  sim.loads.set(g.id, 12000);
  sim.tick(1);
  expect(bank.flow).toBe(-6000);
  expect(small.flow).toBe(-300);
  expect(bank.charge).toBe(1194);
});
test("240 m transformer trunks still charge for cable, and the 16th substation link is the last", () => {
  const { add, hub, sim } = setup();
  const a = add("transformer"),
    b = add("transformer");
  b.x = 240;
  expect(checkWire(a, b, [], { cable: 60 })).toMatchObject({ ok: true, cost: 60 });
  b.x += 0.1;
  expect(checkWire(a, b, [], { cable: 100 }).ok).toBeFalse();
  expect(maxSpan(a, hub)).toBe(60);
  expect(maxSpan(a, add("power_tower"))).toBe(120);
  for (let i = 0; i < 14; i++) sim.addCable(hub.id, add("pole").id, 1);
  expect(sim.cablesOf(hub.id)).toHaveLength(16);
  expect(checkWire(hub, a, sim.cables.values(), { cable: 30 }).ok).toBeFalse();
});
test("SQLite retains breaker settings and clamps out-of-range bank charge", () => {
  const { sim, branch, add } = setup();
  const b = branch("pump", 1).b,
    bank = add("battery_bank");
  bank.charge = 9999;
  const db = new RoomStore(":memory:");
  db.save("grid", { v: 26, branches: [], felled: [], deposits: [], players: {}, ...sim.save() });
  const r = createRoom("grid", db);
  const machines = r.join("A").last("welcome")!.machines;
  expect(machines.find((m) => m.id === b.id)?.gridPriority).toBe(1);
  expect(machines.find((m) => m.id === bank.id)?.charge).toBe(MACHINES.battery_bank.capacity);
  r.room.dispose();
  db.close();
});

test("reclosing needs sustainable battery power, not a single tick of charge", () => {
  const { branch, add, hub, sim } = setup();
  branch("extractor", 1);
  branch("extractor", 1);
  const backup = branch("extractor", 5),
    bank = add("battery_bank");
  sim.addCable(hub.id, bank.id, 1);
  sim.tick(0.05);
  expect(backup.m.shed).toBeTrue();
  bank.charge = 0.005;
  sim.tick(0.05);
  expect(backup.m.shed).toBeTrue();
  bank.charge = 1;
  sim.tick(0.05);
  expect(backup.m.shed).toBeFalse();
});
