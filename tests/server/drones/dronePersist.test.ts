import { expect, test } from "bun:test";
import { MachineSim } from "../../../src/server/machines/MachineSim";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { LOADABLE_VERSIONS, SAVE_VERSION } from "../../../src/server/persist/roomSave";
import type { DroneState } from "../../../src/shared/drones/flight";
import { droneRig } from "../../support/droneRig";
import { createRoom } from "../../support/roomHarness";

const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));

test("a drone saved mid-flight with its cargo picks up where it was and delivers it all after the load", () => {
  const a = droneRig();
  const out = a.port(0, 0, { hasDrone: true, channel: 6, items: { titanium_ingot: 33 } });
  const dst = a.port(250, 0, { droneMode: "receive", channel: 6 });
  a.until(() => a.flight(out)?.phase === "outbound");
  a.run(4);
  const saved = copy({ m: a.build.machines.save(), drones: a.build.drones.list() });
  expect(saved.drones.map((f) => [f.phase, f.cargo])).toEqual([["outbound", ["titanium_ingot", 33]]]);
  const b = droneRig();
  b.build.machines.load(saved.m);
  b.build.drones.load(saved.drones);
  const f = b.flight(out);
  expect([f?.phase, f?.target, f?.cargo, Math.round(f?.t ?? 0)]).toEqual([
    "outbound",
    dst.id,
    ["titanium_ingot", 33],
    4,
  ]);
  b.until(() => !b.flight(out));
  const [home, base] = [b.build.machines.all.get(out.id), b.build.machines.all.get(dst.id)];
  expect([base?.items, home?.items, home?.hasDrone, home?.channel, base?.droneMode]).toEqual([
    { titanium_ingot: 33 },
    {},
    true,
    6,
    "receive",
  ]);
});

test("ports and flights survive SQLite (v10); flights that make no sense are dropped on load", () => {
  expect(SAVE_VERSION).toBeGreaterThanOrEqual(10);
  const store = new RoomStore(":memory:");
  const sim = new MachineSim();
  const tx = sim.add("drone_port", 0, 0, 0, 30, null);
  Object.assign(tx, { hasDrone: true, channel: 7, droneStatus: "away" });
  const rx = sim.add("drone_port", 200, 0, 0, 30, null);
  Object.assign(rx, { droneMode: "receive", channel: 7, items: { coal: 9 } });
  const bare = sim.add("drone_port", 0, 90, 0, 30, null); // no drone: its "flight" is junk
  const at = { x: 60, y: 70, z: 0 };
  const flight: DroneState = {
    ...{ id: tx.id, target: rx.id, phase: "outbound", a: at, b: { x: 200, y: 70, z: 0 } },
    ...{ dur: 7.8, t: 2, cruise: 70, cargo: ["circuit", 40] },
  };
  const junk = [{ ...flight, id: bare.id }, { ...flight, phase: "teleport" }, { ...flight, a: { x: 1 } }, null, 5];
  const m = sim.save();
  const save = {
    v: SAVE_VERSION,
    deposits: [],
    branches: [],
    felled: [],
    players: {},
    ...m,
    drones: [flight, ...junk],
  };
  store.save("dron", copy(save));
  const back = createRoom("dron", store);
  const welcome = back.join("A").last("welcome")!;
  expect(welcome.drones).toEqual([flight]);
  const [t, r] = welcome.machines;
  expect([t?.hasDrone, t?.channel, t?.droneMode, r?.droneMode, r?.channel, r?.items]).toEqual([
    true,
    7,
    "send",
    "receive",
    7,
    { coal: 9 },
  ]);
  back.room.save();
  const again = store.load("dron");
  expect([again?.v, (again?.drones?.[0] as DroneState | undefined)?.cargo, again?.drones?.length]).toEqual([
    SAVE_VERSION,
    ["circuit", 40],
    1,
  ]);
  back.room.dispose();
});

test("saves from v1 to v9 still load, with no drones flying", () => {
  expect(LOADABLE_VERSIONS.slice(0, 10)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const store = new RoomStore(":memory:");
  const sim = new MachineSim();
  sim.add("storage", -10, 0, 0, 30, null);
  sim.add("battery", 10, 0, 0, 30, null);
  const m = sim.save();
  for (const v of [1, 5, 9]) {
    store.save(`vieja${v}`, copy({ v, deposits: [], branches: [], felled: [], players: {}, ...m }));
    const back = createRoom(`vieja${v}`, store);
    const welcome = back.join("A").last("welcome")!;
    expect([welcome.drones, welcome.machines.map((x) => [x.type, x.hasDrone, x.channel])]).toEqual([
      [],
      [
        ["storage", undefined, undefined],
        ["battery", undefined, undefined],
      ],
    ]);
    back.room.dispose();
  }
});
