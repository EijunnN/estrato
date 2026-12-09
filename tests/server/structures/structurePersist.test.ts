import { expect, test } from "bun:test";
import { MachineSim } from "../../../src/server/machines/MachineSim";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { LOADABLE_VERSIONS, SAVE_VERSION } from "../../../src/server/persist/roomSave";
import { roomSeed } from "../../../src/shared/util/math";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { createRoom } from "../../support/roomHarness";

test("foundations, ramps and walls survive a save in SQLite (compact), with machines on them at their height", () => {
  const store = new RoomStore(":memory:");
  const world = new WorldGen(roomSeed("nave"));
  const H = Math.round(world.height(0, 0)) + 1;
  const sim = new MachineSim();
  const st = sim.add("storage", 0, 0, 0, 30, null);
  st.y = H;
  const m = sim.save();
  const structures = [
    [1, "foundation", 0, H, 0, 0],
    [2, "ramp", 0, H, 8, 2],
    [3, "wall", 4, H, 0, 1],
  ];
  const save = { v: SAVE_VERSION, deposits: [], branches: [], felled: [], players: { Ana: { foundation: 5 } }, ...m };
  store.save("nave", JSON.parse(JSON.stringify({ ...save, structures, next: { ...m.next, structure: 9 } })));
  const back = createRoom("nave", store, {});
  const ana = back.join("Ana");
  const welcome = ana.last("welcome")!;
  expect(welcome.structures.map((s) => [s.id, s.type, s.y])).toEqual([
    [1, "foundation", H],
    [2, "ramp", H],
    [3, "wall", H],
  ]);
  expect(welcome.structures[1]?.rot).toBeCloseTo(Math.PI, 6);
  expect(welcome.machines[0]?.y).toBe(H);
  // A new piece continues the ids; it is all saved again as compact rows.
  back.moveTo(ana, world, 2, 2);
  back.send(ana, { t: "structure", type: "foundation", x: 8.6, y: H, z: 0.5, rot: 0 });
  expect(ana.last("structured")).toEqual({ t: "structured", ok: true });
  back.room.save();
  const saved = store.load("nave");
  expect(saved?.v).toBe(7);
  expect(saved?.structures?.map((s) => s.slice(0, 2))).toEqual([
    [1, "foundation"],
    [2, "ramp"],
    [3, "wall"],
    [9, "foundation"],
  ]);
  expect(saved?.next.structure).toBe(10);
  expect(saved?.machines[0]?.y).toBe(H);
  back.room.dispose();
});

test("saves from v1 to v6 still load, with no pieces and machines on the ground", () => {
  expect(LOADABLE_VERSIONS).toEqual([1, 2, 3, 4, 5, 6, 7]);
  const store = new RoomStore(":memory:");
  const sim = new MachineSim();
  sim.add("storage", 6, 0, 0, 30, null);
  const m = sim.save();
  for (const v of [1, 6]) {
    store.save(
      `vieja${v}`,
      JSON.parse(JSON.stringify({ v, deposits: [], branches: [], felled: [], players: {}, ...m })),
    );
    const back = createRoom(`vieja${v}`, store);
    const welcome = back.join("A").last("welcome")!;
    expect(welcome.structures).toEqual([]);
    expect(welcome.machines[0]?.y).toBeUndefined();
    back.room.dispose();
  }
});
