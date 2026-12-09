import { expect, test } from "bun:test";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { LOADABLE_VERSIONS, SAVE_VERSION } from "../../../src/server/persist/roomSave";
import type { TrainState } from "../../../src/shared/trains/trainState";
import { createRoom } from "../../support/roomHarness";
import { trainRig } from "../../support/trainRig";

const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));

/** A loaded train halfway between A (loading) and B (unloading, line 2), as the room would save it. */
function midTrip() {
  const r = trainRig({ train: 1 });
  const a = r.station(0, 0, 0, { items: { circuit: 250 }, trainLine: 2 });
  const b = r.station(0, 60, 0, { trainMode: "unload", trainLine: 2 });
  const pillar = r.pillar(0, 30);
  r.join(a, pillar);
  r.join(pillar, b);
  r.say({ t: "train", id: a.id, op: "deploy" });
  const train = r.trains()[0] as TrainState;
  r.until(() => (train.leg?.t ?? 0) > 3);
  return { ...r, a, b, pillar, train };
}

test("a train saved mid-trip with its cargo carries on from the same spot after loading (v12)", () => {
  const src = midTrip();
  const save = copy({ m: src.build.machines.save(), rw: src.build.railway.save() });
  expect([save.rw.rails.length, save.rw.trains[0]?.cargo, save.rw.trains[0]?.line]).toEqual([2, { circuit: 250 }, 2]);
  const dst = trainRig();
  dst.build.machines.load(save.m);
  dst.build.railway.load(save.rw);
  const [t] = dst.trains();
  expect([t?.leg?.route.to, t?.leg?.t, t?.cargo]).toEqual([src.b.id, save.rw.trains[0]?.leg?.t, { circuit: 250 }]);
  dst.until(() => t?.at === src.b.id);
  dst.run(10);
  const b = dst.build.machines.all.get(src.b.id);
  expect([b?.items, b?.trainMode, b?.trainLine, t?.cargo]).toEqual([{ circuit: 250 }, "unload", 2, {}]);
});

test("rails, station settings and trains survive SQLite; broken trains are dropped or sent home", () => {
  expect(SAVE_VERSION).toBeGreaterThanOrEqual(12);
  const src = midTrip();
  const m = src.build.machines.save();
  const rw = src.build.railway.save();
  const real = rw.trains[0] as TrainState;
  const junk = [
    { ...real, id: 99, home: 4242 }, // its station is gone: dropped
    { ...real, id: 98, home: src.b.id, leg: { ...real.leg, route: { ...real.leg?.route, steps: [{ rail: 777 }] } } },
    null,
    "train",
  ];
  const store = new RoomStore(":memory:");
  const save = { v: SAVE_VERSION, deposits: [], branches: [], felled: [], players: {}, ...m };
  store.save("via", copy({ ...save, next: { ...m.next, ...rw.next }, rails: rw.rails, trains: [real, ...junk] }));
  const back = createRoom("via", store);
  const welcome = back.join("A").last("welcome")!;
  expect(welcome.rails.map((r) => [r.a, r.b])).toEqual(rw.rails.map((r) => [r.a, r.b]));
  expect(welcome.trains.map((t) => [t.id, t.home, t.at, t.cargo])).toEqual([
    [real.id, src.a.id, null, { circuit: 250 }],
    [98, src.b.id, src.b.id, { circuit: 250 }], // a route over a rail that is gone: back at its station
  ]);
  const st = welcome.machines.find((x) => x.id === src.b.id);
  expect([st?.trainMode, st?.trainLine]).toEqual(["unload", 2]);
  back.room.save();
  const again = store.load("via");
  expect([again?.v, again?.rails?.length, again?.trains?.length]).toEqual([SAVE_VERSION, 2, 2]);
  back.room.dispose();
});

test("saves from v1 to v11 still load, with no track and no trains", () => {
  expect(LOADABLE_VERSIONS.slice(0, 12)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  const store = new RoomStore(":memory:");
  const m = trainRig().build.machines.save();
  for (const v of [1, 6, 10, 11]) {
    store.save(`old${v}`, copy({ v, deposits: [], branches: [], felled: [], players: {}, ...m }));
    const back = createRoom(`old${v}`, store);
    const welcome = back.join("A").last("welcome")!;
    expect([welcome.rails, welcome.trains, welcome.machines.length]).toEqual([[], [], 1]);
    back.room.dispose();
  }
});
