import { expect, test } from "bun:test";
import { MachineSim } from "../../../src/server/machines/MachineSim";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { LOADABLE_VERSIONS, SAVE_VERSION } from "../../../src/server/persist/roomSave";
import { machinePorts } from "../../../src/shared/data/ports";
import { createRoom } from "../../support/roomHarness";

/** A 3-floor lift, a support raised 6 m, a pipe support stacked 4 m up, and a storage with a stray `floors`. */
function saved() {
  const sim = new MachineSim();
  const lift = sim.add("lift", 0, 0, 0, 30, null);
  lift.floors = 3;
  const belt = sim.add("support", 8, 0, 0, 30, null);
  belt.y = 12.5;
  const pipe = sim.add("pipe_support", 8, 6, 0, 30, null);
  pipe.y = 9;
  const box = sim.add("storage", -8, 0, 0, 30, null);
  Object.assign(box, { floors: 2 });
  return sim.save();
}

test("v17 saves lift floors and raised supports in SQLite", () => {
  expect(SAVE_VERSION).toBeGreaterThanOrEqual(17);
  const store = new RoomStore(":memory:");
  const m = saved();
  store.save(
    "autopista",
    JSON.parse(JSON.stringify({ v: SAVE_VERSION, deposits: [], branches: [], felled: [], players: {}, ...m })),
  );
  const back = createRoom("autopista", store);
  const welcome = back.join("A").last("welcome")!;
  expect(welcome.machines.map((x) => [x.type, x.floors, x.y])).toEqual([
    ["lift", 3, undefined],
    ["support", undefined, 12.5],
    ["pipe_support", undefined, 9],
    ["storage", undefined, undefined],
  ]);
  back.room.save();
  const again = store.load("autopista");
  expect([again?.v, again?.machines[0]?.floors, again?.machines[1]?.y]).toEqual([SAVE_VERSION, 3, 12.5]);
  back.room.dispose();
});

test("saves from v1 to v16 still load: every lift one floor high, its top mouth at 4.9 m", () => {
  expect(LOADABLE_VERSIONS.slice(0, 17)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17]);
  const store = new RoomStore(":memory:");
  const sim = new MachineSim();
  sim.add("lift", 0, 0, 0, 30, null);
  const m = sim.save();
  for (const v of [1, 8, 16]) {
    store.save(
      `vieja${v}`,
      JSON.parse(JSON.stringify({ v, deposits: [], branches: [], felled: [], players: {}, ...m })),
    );
    const back = createRoom(`vieja${v}`, store);
    const [lift] = back.join("A").last("welcome")!.machines;
    expect([lift?.floors, machinePorts(lift!)[1]?.y]).toEqual([undefined, 4.9]);
    back.room.dispose();
  }
});
