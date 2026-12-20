import { expect, test } from "bun:test";
import { total } from "../../../src/server/machines/consumers";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { obstructsRoad, roadHit } from "../../../src/shared/freight/corridor";
import { sample, speed } from "../../../src/shared/freight/fleet";
import { createRoom } from "../../support/roomHarness";
import { trainRig } from "../../support/trainRig";

test("Condor stops at a full dock, survives SQLite, unloads once, refunds all modules", () => {
  const r = trainRig({ heavy_frame: 6, drone: 4, motor: 8, antigrav_core: 1 });
  const a = r.station(0, 0, 0, { items: { coal: 520 } }),
    b = r.station(600, 0, 0, { trainMode: "unload", items: { coal: 580 } });
  const id = a.id;
  r.say({ t: "train", id, op: "airlift" });
  expect(r.p.inventory.drone).toBe(4);
  r.say({ t: "train", id, op: "route" });
  r.say({ t: "train", id, op: "airlift" });
  r.say({ t: "train", id, op: "boost" });
  expect(speed(a.freight!.service!)).toBeCloseTo(64.6);
  r.run(25);
  expect(b.items.coal).toBe(600);
  expect(a.freight?.service?.cargo.coal).toBe(460);
  r.say({ t: "train", id, op: "recover" });
  expect(r.p.inventory.drone).toBe(0);
  const store = new RoomStore(":memory:");
  store.save("condor", { v: 26, branches: [], felled: [], deposits: [], players: {}, ...r.build.machines.save() });
  const loaded = createRoom("condor", store);
  const joined = loaded.join("A").last("welcome")!;
  expect(joined.machines.find((m) => m.id === id)?.freight?.service?.cargo.coal).toBe(460);
  loaded.room.dispose();
  store.close();
  r.say({ t: "train", id, op: "pauseFleet" });
  b.items = {};
  r.run(20);
  expect([a.items.coal, b.items.coal]).toEqual([40, 460]);
  r.say({ t: "train", id, op: "recover" });
  expect(r.p.inventory).toMatchObject({ drone: 4, antigrav_core: 1, heavy_frame: 6, motor: 8 });
  expect(r.build.railway.busy(b.id)).toBeNull();
});
test("Mole returns ore to its originating load station", () => {
  const r = trainRig({ extractor: 1, drone: 2, hauler: 1 });
  const a = r.station(0, 0);
  r.say({ t: "train", id: a.id, op: "dig" });
  r.run(90);
  expect(total(a.items)).toBeGreaterThanOrEqual(90);
  expect(a.freight?.service?.delivered).toBe(total(a.items));
});
test("recorded path follows its bends and releases an incomplete recording on leave", () => {
  const r = trainRig({ hauler: 1 });
  const a = r.station(0, 0, 0, { items: { coal: 180 } }),
    b = r.station(48, 0, 0, { trainMode: "unload" });
  const log = () => r.say({ t: "train", id: a.id, op: "record" });
  log();
  r.build.leave(r.p);
  expect(r.build.railway.heavy.orders.logs.size).toBe(0);
  log();
  for (const x of [8, 16, 24, 32, 40]) {
    r.p.state.x = x;
    r.p.state.z = x === 24 ? 4 : 0;
    r.run(0.1);
  }
  r.say({ t: "train", id: b.id, op: "record" });
  const s = a.freight?.service;
  expect(s?.kind).toBe("record");
  expect(obstructsRoad([a, b], { height: () => 0 }, (road) => roadHit(road, { x: 24, z: 4 }, 0, 3, 1))).toBe(true);
  expect(sample(s!.path, s!.length / 2).z).toBeCloseTo(4);
  r.run(15);
  expect(b.items.coal).toBe(180);
});
test("road tanker conserves liquid and refuses a different fluid at the receiver", () => {
  const r = trainRig({ hauler: 1, concrete: 25, tank_wagon: 1 });
  const a = r.station(0, 0),
    b = r.station(100, 0, 0, { trainMode: "unload" });
  const dock = (x: number) => {
    const d = r.build.machines.add("fluid_dock", x, 11, 0, 0, null);
    r.build.machines.addCable(r.gen.id, d.id, 1);
    return d;
  };
  const from = dock(0),
    to = dock(100);
  Object.assign(from, { fluid: "water", water: 100 });
  Object.assign(to, { fluid: "gas", water: 25 });
  for (const op of ["route", "road", "tankTruck"] as const) r.say({ t: "train", id: a.id, op });
  r.run(16);
  expect(a.road?.tank?.litres).toBeCloseTo(100);
  expect(to.water).toBe(25);
  r.say({ t: "train", id: a.id, op: "tankTruck" });
  expect(r.p.inventory.tank_wagon).toBe(0);
  to.water = 0;
  to.fluid = null;
  r.run(6);
  expect(to.water).toBeCloseTo(100);
  expect(a.road?.delivered).toBeCloseTo(100);
  expect(r.build.railway.busy(b.id)).toBeTruthy();
});
test("a successful departure rotates scheduled destinations and starts the interval", () => {
  const r = trainRig();
  const a = r.station(0, 0, 0, { items: { coal: 10 } }),
    b = r.station(0, 45, 0, { trainMode: "unload" }),
    c = r.station(0, -45, 0, { trainMode: "unload" });
  r.join(a, b);
  r.join(a, c);
  for (const op of ["route", "schedule", "route", "schedule", "interval"] as const) r.say({ t: "train", id: a.id, op });
  expect(a.freight?.stops).toEqual([b.id, c.id]);
  r.build.railway.trains.deploy(a);
  r.run(5);
  expect(a.freight?.stops).toEqual([c.id, b.id]);
  expect(a.freight?.cooldown).toBeGreaterThan(25);
  r.run(12);
  a.items = { coal: 10 };
  r.run(10);
  expect(c.items.coal ?? 0).toBe(0);
  r.run(30);
  expect(c.items.coal).toBe(10);
});

test("a nearby powered pump pays for express refuelling once per departure", () => {
  const r = trainRig({ heavy_frame: 6, drone: 4, motor: 8 });
  const a = r.station(0, 0, 0, { items: { coal: 200 } });
  r.station(400, 0, 0, { trainMode: "unload" });
  const pump = r.build.machines.add("fuel_station", 0, 12, 0, 0, null);
  r.build.machines.addCable(r.gen.id, pump.id, 1);
  pump.fluids = { fuel: 2 };
  for (const op of ["route", "airlift"] as const) r.say({ t: "train", id: a.id, op });
  r.run(1);
  expect(pump.fluids.fuel).toBe(1);
  expect(a.freight?.service?.cargo.coal).toBe(200);
});
test("a blocked trace consumes no Titan", () => {
  const r = trainRig({ hauler: 1 });
  const a = r.station(0, 0),
    b = r.station(48, 0, 0, { trainMode: "unload" });
  r.build.machines.add("storage", 24, 0, 0, 0, null);
  r.say({ t: "train", id: a.id, op: "record" });
  for (const x of [10, 20, 30, 40]) {
    r.p.state.x = x;
    r.run(0.1);
  }
  r.say({ t: "train", id: b.id, op: "record" });
  expect(a.freight?.service).toBeUndefined();
  expect(r.p.inventory.hauler).toBe(1);
});
