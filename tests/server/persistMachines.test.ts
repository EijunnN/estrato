import { expect, test } from "bun:test";
import { MachineSim } from "../../src/server/machines/MachineSim";
import { RoomStore } from "../../src/server/persist/RoomStore";
import { SAVE_VERSION } from "../../src/server/persist/roomSave";
import type { MachineState } from "../../src/shared/net/protocol";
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

test("splitters and mergers, what they hold and their belts survive a save in SQLite", () => {
  const store = new RoomStore(":memory:");
  const sim = new MachineSim();
  const ex = sim.add("extractor", 0, -16, -Math.PI / 2, 30, null, "coal");
  const sp = sim.add("splitter", 0, 0, 0, 30, null);
  sp.items = { coal: 1 };
  const mg = sim.add("merger", 0, 14, 0, 30, null);
  const st = sim.add("storage", 2.39, 27, 0, 30, null);
  const belt = (id: number, from: number, fromPort: number, to: number, toPort: number) => ({
    ...{ id, from, fromPort, to, toPort, length: 11, cost: 6 },
    items: [{ id: id * 10, item: "coal" as const, d: 4 }],
  });
  const belts = [belt(1, ex.id, 0, sp.id, 0), belt(2, sp.id, 1, mg.id, 0), belt(3, mg.id, 3, st.id, 0)];
  const m = sim.save();
  const save = { v: SAVE_VERSION, deposits: [], branches: [], felled: [], players: {}, ...m, belts };
  store.save("reparto", { ...save, next: { ...m.next, belt: 4 } });
  const back = createRoom("reparto", store);
  const w = back.join("A").last("welcome")!;
  const kept = (x: MachineState) => [x.id, x.type, x.items];
  expect(w.machines.filter((x) => x.type === "splitter" || x.type === "merger").map(kept)).toEqual([
    [sp.id, "splitter", { coal: 1 }],
    [mg.id, "merger", {}],
  ]);
  expect(w.belts).toEqual(belts);
  back.room.save();
  const again = store.load("reparto");
  expect(again?.machines.find((x) => x.id === sp.id)?.items).toEqual({ coal: 1 });
  expect(again?.belts?.map((b) => [b.from, b.fromPort, b.to, b.toPort])).toEqual([
    [ex.id, 0, sp.id, 0],
    [sp.id, 1, mg.id, 0],
    [mg.id, 3, st.id, 0],
  ]);
  back.room.dispose();
  store.close();
});

test("an assembler keeps its recipe, both ingredients, what it made and its progress through a save in SQLite", () => {
  const store = new RoomStore(":memory:");
  const sim = new MachineSim();
  const asm = sim.add("assembler", 0, 0, 0, 30, null);
  Object.assign(asm, { recipe: "circuit", input: { ferrite_ingot: 12, copper_ingot: 30 }, output: { circuit: 4 } });
  asm.progress = 0.5;
  const sm = sim.add("smelter", -16, 10, 0, 30, null);
  const items = [{ id: 40, item: "copper_ingot" as const, d: 3 }];
  const belt = { id: 1, from: sm.id, fromPort: 1, to: asm.id, toPort: 1, length: 12, cost: 6, items };
  const m = sim.save();
  // A second assembler as an older save would hold it: only the fields every machine has.
  const bare = { id: 9, type: "assembler" as const, x: 20, z: 0, rot: 0, hue: 30, node: null };
  const save = { v: SAVE_VERSION, deposits: [], branches: [], felled: [], players: {}, ...m, belts: [belt] };
  store.save("taller", { ...save, machines: [...m.machines, bare], next: { ...m.next, belt: 2 } });
  const back = createRoom("taller", store);
  const w = back.join("A").last("welcome")!;
  const kept = (x?: Partial<MachineState>) => x && [x.recipe, x.input, x.output, x.progress];
  expect(kept(w.machines.find((x) => x.id === asm.id))).toEqual([
    "circuit",
    { ferrite_ingot: 12, copper_ingot: 30 },
    { circuit: 4 },
    0.5,
  ]);
  expect(kept(w.machines.find((x) => x.id === 9))).toEqual([null, {}, {}, 0]);
  expect(w.belts).toEqual([belt]);
  back.room.save();
  expect(kept(store.load("taller")?.machines.find((x) => x.id === asm.id))?.[0]).toBe("circuit");
  back.room.dispose();
  store.close();
});

test("pipes, a pump's and a turbine's water survive a v4 save in SQLite; v3 saves load with no pipes", () => {
  const store = new RoomStore(":memory:");
  const sim = new MachineSim();
  const pump = sim.add("pump", 0, 0, 0, 30, null);
  const tur = sim.add("turbine", 20, 0, 0, 30, null);
  Object.assign(pump, { water: 12.5 });
  Object.assign(tur, { water: 28, fuel: { coal: 9 } });
  const pipe = { id: 4, a: pump.id, b: tur.id, length: 21, cost: 11, flow: 1.7 };
  const m = sim.save();
  const save = { v: SAVE_VERSION, deposits: [], branches: [], felled: [], players: {}, ...m, belts: [] };
  store.save("vapor", { ...save, pipes: [pipe], next: { ...m.next, belt: 1, pipe: 5 } });
  const back = createRoom("vapor", store);
  const w = back.join("A").last("welcome")!;
  expect(w.pipes).toEqual([{ ...pipe, flow: 0, fluid: null }]); // flow and fluid are worked out again
  expect(w.machines.map((x) => [x.type, x.water])).toEqual([
    ["pump", 12.5],
    ["turbine", 28],
  ]);
  back.room.save();
  expect([store.load("vapor")?.v, store.load("vapor")?.pipes?.length, store.load("vapor")?.next.pipe]).toEqual([
    SAVE_VERSION,
    1,
    5,
  ]);
  back.room.dispose();
  // A save from before pipes: no pipes, and its machines hold no water.
  store.save("viejo", {
    ...save,
    v: 3,
    machines: [{ id: 1, type: "generator", x: 0, z: 0, rot: 0, hue: 30, node: null }],
  });
  const older = createRoom("viejo", store);
  const old = older.join("B").last("welcome")!;
  expect([old.pipes, old.machines[0]?.water]).toEqual([[], 0]);
  older.room.dispose();
  store.close();
});
