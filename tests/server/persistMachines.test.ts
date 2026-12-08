import { expect, test } from "bun:test";
import { MachineSim } from "../../src/server/machines/MachineSim";
import { RoomStore } from "../../src/server/persist/RoomStore";
import { SAVE_VERSION } from "../../src/server/persist/roomSave";
import { roomSeed } from "../../src/shared/util/math";
import { WorldGen } from "../../src/shared/world/worldgen";
import { createRoom } from "../support/roomHarness";

test("belts and the items riding them survive a save in SQLite; new belt ids continue; old items get ids", () => {
  const store = new RoomStore(":memory:");
  const sim = new MachineSim();
  const ex = sim.add("extractor", 0, 0, 0, 30, null);
  const st = sim.add("storage", 12, 0, 0, 30, null);
  const sm = sim.add("smelter", 24, 0, 0, 30, null);
  const riding = [
    { id: 7, item: "ferrite_ore" as const, d: 4.2 },
    { id: 9, item: "ferrite_ore" as const, d: 2.9 },
  ];
  const belt = { id: 3, from: ex.id, fromPort: 0, to: st.id, toPort: 0, length: 6.2, cost: 4, items: riding };
  // Saved before items had ids.
  const old = {
    id: 4,
    from: st.id,
    fromPort: 1,
    to: sm.id,
    toPort: 0,
    length: 5,
    cost: 3,
    items: [
      { item: "coal", d: 3 },
      { item: "coal", d: 1 },
    ],
  };
  const m = sim.save();
  const save = { v: SAVE_VERSION, deposits: [], branches: [], felled: [], players: {}, ...m, belts: [belt] };
  store.save("cintas", JSON.parse(JSON.stringify({ ...save, belts: [belt, old], next: { ...m.next, belt: 5 } })));
  const back = createRoom("cintas", store);
  const ids = (b?: { items: { id: number }[] }) => b?.items.map((it) => it.id);
  const welcome = back.join("A").last("welcome")!;
  expect(welcome.belts[0]).toEqual(belt);
  expect(ids(welcome.belts[1])).toEqual([10, 11]);
  back.room.save();
  expect(store.load("cintas")?.belts?.flatMap((b) => b.items.map((it) => [it.id, it.item]))).toEqual([
    [7, "ferrite_ore"],
    [9, "ferrite_ore"],
    [10, "coal"],
    [11, "coal"],
  ]);
  expect(store.load("cintas")?.next.belt).toBe(5);
  back.room.dispose();
  store.close();
});

test("a coal extractor keeps its ore across a save; older extractors drill what their deposit holds", () => {
  const store = new RoomStore(":memory:");
  const sim = new MachineSim();
  const world = new WorldGen(roomSeed("carbon"));
  const coal = world.depositsNear(0, 0, 320).find((n) => n.type === "coal");
  const ferrite = world.depositsNear(0, 0, 60)[0];
  if (!coal || !ferrite) throw new Error("the world has coal and ferrite near spawn");
  sim.add("extractor", coal.x, coal.z, 0, 30, coal.id, "coal").stored = 7;
  const m = sim.save();
  // Saved before coal existed: no `ore` field at all.
  const old = [coal, ferrite].map((n, i) => ({
    id: 10 + i,
    type: "extractor" as const,
    x: n.x,
    z: n.z,
    rot: 0,
    hue: 0,
    node: n.id,
  }));
  const save = { v: SAVE_VERSION, deposits: [], branches: [], felled: [], players: {}, belts: [], cables: [] };
  store.save("carbon", { ...save, machines: [...m.machines, ...old], next: { machine: 20, cable: 1, belt: 1 } });
  const back = createRoom("carbon", store);
  const ores = back
    .join("A")
    .last("welcome")!
    .machines.map((x) => [x.id, x.ore, x.stored]);
  expect(ores).toEqual([
    [1, "coal", 7],
    [10, "coal", 0],
    [11, "ferrite_ore", 0],
  ]);
  back.room.save();
  expect(store.load("carbon")?.machines.map((x) => x.ore)).toEqual(["coal", "coal", "ferrite_ore"]);
  back.room.dispose();
  store.close();
});
