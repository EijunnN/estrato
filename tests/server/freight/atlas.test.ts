import { expect, test } from "bun:test";
import { Blocks } from "../../../src/server/freight/blocks";
import { restore } from "../../../src/server/industry/restore";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { beltTier, machinePorts, tierOf } from "../../../src/shared/data/ports";
import { contract } from "../../../src/shared/industry/contracts";
import { BELT, beltSpeed } from "../../../src/shared/rules/belts";
import type { TrainRoute } from "../../../src/shared/trains/trainState";
import { createRoom } from "../../support/roomHarness";
import { trainRig } from "../../support/trainRig";

test("road delivery, partial unload, full stop, atomic removal and SQLite in transit", () => {
  const r = trainRig({ hauler: 1, concrete: 25 });
  const a = r.station(0, 0, 0, { items: { coal: 180 } });
  const b = r.station(100, 0, 0, { trainMode: "unload", items: { coal: 550 } });
  const id = a.id;
  r.say({ t: "train", id, op: "road" });
  expect(r.p.inventory.hauler).toBe(1);
  r.say({ t: "train", id, op: "route" });
  r.say({ t: "train", id, op: "road" });
  expect(r.p.inventory.hauler).toBe(0);
  r.run(4);
  expect(a.road?.cargo.coal).toBe(180);
  expect(r.build.railway.busy(b.id)).toBeTruthy();
  r.say({ t: "train", id, op: "road" });
  expect(a.road?.to).toBe(b.id);
  const store = new RoomStore(":memory:");
  store.save("atlas", { v: 26, branches: [], felled: [], deposits: [], players: {}, ...r.build.machines.save() });
  const loaded = createRoom("atlas", store);
  const saved = loaded
    .join("A")
    .last("welcome")!
    .machines.find((m) => m.id === id)!;
  expect(saved.road).toEqual(a.road);
  loaded.room.dispose();
  store.close();
  r.run(6);
  expect([a.road?.cargo.coal, b.items.coal]).toEqual([130, 600]);
  b.items = {};
  r.run(1);
  expect([a.road?.delivered, b.items.coal]).toEqual([180, 130]);
  r.say({ t: "train", id, op: "road" });
  expect([a.road, r.p.inventory.hauler, r.p.inventory.concrete]).toEqual([undefined, 1, 25]);
});

test("extended train, station hub, routing and cargo survive reload", () => {
  const r = trainRig({ train: 2, boxcar: 2, storage3: 1 });
  const a = r.station(0, 0),
    b = r.station(0, 54, 0, { trainMode: "unload" });
  r.join(a, b);
  for (const op of ["deploy", "boxcar", "boxcar", "twin", "priority", "dwell", "route", "hub"] as const)
    r.say({ t: "train", id: a.id, op });
  expect(a.freight).toMatchObject({ hub: true, priority: true, dwell: 15, route: b.id });
  a.items.coal = 960;
  r.run(10);
  const t = r.trains()[0]!;
  expect(t).toMatchObject({ cars: 2, twin: true, cargo: { coal: 900 }, at: a.id });
  r.say({ t: "train", id: a.id, op: "boxcar" });
  expect(t.cars).toBe(2);
  const dst = trainRig();
  dst.build.machines.load(structuredClone(r.build.machines.save()));
  dst.build.railway.load(r.build.railway.save());
  expect(dst.trains()[0]).toMatchObject({ cars: 2, twin: true, cargo: { coal: 900 } });
  expect(dst.trains()[0]!.wait).toBeCloseTo(t.wait, 2);
  dst.run(27);
  expect(dst.build.machines.all.get(b.id)?.items.coal).toBe(600);
});
test("crossing routes exclude each other at grade but allow a flyover", () => {
  for (const h of [0, 12]) {
    const r = trainRig();
    const [a, b, c, d] = [
      r.station(0, -25, 0, { y: 50 }),
      r.station(0, 25, 0, { y: 50 }),
      r.station(-25, 0, Math.PI / 2, { y: 50 + h }),
      r.station(25, 0, Math.PI / 2, { y: 50 + h }),
    ];
    const route = (from: number, to: number, rail: number): TrainRoute => ({
      from,
      to,
      out: 0,
      in: 1,
      steps: [{ rail, rev: false }],
    });
    const one = route(a.id, b.id, r.join(a, b).id),
      two = route(c.id, d.id, r.join(c, d).id);
    const t = r.build.railway.trains.deploy(a);
    t.at = null;
    t.leg = { route: one, t: 1, length: 50, lead: true };
    const blocks = new Blocks(r.build.machines, r.build.railway.rails, { height: () => 0 });
    expect(blocks.clear(two, 100, [t])).toBe(h > 0);
    expect(blocks.clear(one, 100, [t])).toBeFalse();
    expect(blocks.clear(two, 100, [])).toBeTrue();
  }
});
test("old contracts keep their identity and new colonies require Atlas in phase seven", () => {
  expect(contract(restore({ step: 4, active: true }, 25).step).name).toBe("industry.shipyard");
  expect(contract(restore({ step: 4 }, 26).step)).toMatchObject({ phase: 7, road: 540, rail: 1200 });
  expect(contract(restore({ step: 5 }, 25).step).name).toBe("industry.beacon");
});
test("belt IDs are stable and lift reaches eight floors", () => {
  expect(beltTier(3)).toBe(tierOf("grav_conduit")!);
  expect(["belt3", "belt4", "belt5"].map((id) => (beltSpeed(tierOf(id)) / BELT.ITEM_SPACING) * 60)).toEqual([
    360, 600, 900,
  ]);
  expect(machinePorts({ type: "lift", floors: 8 })[1]?.y).toBe(32.9);
});

test("a saturated Mk5 carries 900 units per minute in the real simulation", () => {
  const r = trainRig();
  const sim = r.build.machines;
  const a = sim.add("storage3", 0, 0, 0, 0, null),
    b = sim.add("storage3", 20, 0, 0, 0, null);
  a.items.coal = 1500;
  r.build.belts.add({ from: a.id, to: b.id, fromPort: 4, toPort: 0 }, 12, 6, 6);
  r.run(5);
  const before = b.items.coal ?? 0;
  r.run(60);
  expect((b.items.coal ?? 0) - before).toBe(900);
});

test("blocked corridors cost nothing and restored roads cannot refund forged concrete", () => {
  const r = trainRig({ hauler: 1, concrete: 25 });
  const a = r.station(0, 0),
    b = r.station(100, 0, 0, { trainMode: "unload" });
  r.station(40, 0);
  r.say({ t: "train", id: a.id, op: "route" });
  r.say({ t: "train", id: a.id, op: "road" });
  expect(a.road).toBeUndefined();
  expect(r.p.inventory).toMatchObject({ hauler: 1, concrete: 25 });
  a.road = { to: b.id, cargo: { coal: 555 }, cost: 500, progress: 2, returning: true, delivered: -1 };
  r.build.railway.load({});
  expect(a.road).toMatchObject({ cost: 25, cargo: { coal: 180 }, returning: false, progress: 1, delivered: 0 });
  r.say({ t: "train", id: b.id, op: "mode", mode: "load" });
  expect(b.trainMode).toBe("unload");
});
