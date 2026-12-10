import { expect, test } from "bun:test";
import { MachineSim } from "../../src/server/machines/MachineSim";
import { RoomStore } from "../../src/server/persist/RoomStore";
import { SAVE_VERSION } from "../../src/server/persist/roomSave";
import { DepositLedger } from "../../src/server/state/DepositLedger";
import { INVENTORY_CAP } from "../../src/server/state/Inventories";
import type { ServerPlayer } from "../../src/server/state/players";
import { depositRadius, WorldGen } from "../../src/shared/world/worldgen";
import { buildRig } from "../support/buildRig";
import { createRoom, testKey } from "../support/roomHarness";

test("a room saved and opened again keeps its changes and each player's inventory", async () => {
  const store = new RoomStore(":memory:");
  const first = createRoom("guardada", store);
  const world = new WorldGen(first.room.seed);
  const ana = first.join("Ana");
  let pile = world.vegetationChunk(0, 0).branches[0];
  for (let i = 1; !pile; i++) pile = world.vegetationChunk(i, 0).branches[0];
  first.moveTo(ana, world, pile.x + 1, pile.z);
  first.send(ana, { t: "pickup", id: pile.id });
  const node = world.depositsNear(0, 0, 60)[0]!;
  first.moveTo(ana, world, node.x + depositRadius(node) + 0.5, node.z);
  await Bun.sleep(600);
  first.send(ana, { t: "mine", node: node.id });
  expect(ana.inventory()).toEqual({ branches: 3, ferrite_ore: 1 });
  first.leave(ana);
  first.room.save();
  first.room.dispose();

  const second = createRoom("guardada", store);
  const back = second.join("Ana");
  const w = back.last("welcome")!;
  expect(w.inventory).toEqual({ branches: 3, ferrite_ore: 1 });
  expect(w.taken).toContain(pile.id);
  expect(w.nodes).toContainEqual([node.id, 59]);
  expect(second.join("Beto").last("welcome")!.inventory).toEqual({});
  second.room.dispose();
  store.close();
});

test("machines and cables survive a save; new ids continue after the saved ones", () => {
  const sim = new MachineSim();
  const g = sim.add("generator", 0, 0, 0, 30, null);
  const e = sim.add("extractor", 8, 0, 0, 30, 4);
  sim.addCable(g.id, e.id, 2);
  g.fuel.logs = 3;
  const copy = new MachineSim();
  copy.load(JSON.parse(JSON.stringify(sim.save())));
  expect(copy.save()).toEqual(sim.save());
  expect(copy.add("pole", 4, 4, 0, 30, null).id).toBe(3);
  expect(copy.addCable(1, 3, 1).id).toBe(2);
});

test("dismantling with a full inventory is refused instead of losing what the machine held", () => {
  const { build, p, sent } = buildRig({ ferrite_ore: INVENTORY_CAP - 5 });
  const ex = build.machines.add("extractor", 1, 0, 0, 30, null);
  ex.stored = 20;
  build.handle(p, { t: "machine", id: ex.id, op: "dismantle" });
  expect(build.machines.all.has(ex.id)).toBe(true);
  expect(sent.at(-1)).toMatchObject({ t: "built", ok: false });
  p.inventory.ferrite_ore = 10;
  build.handle(p, { t: "machine", id: ex.id, op: "dismantle" });
  expect(build.machines.all.has(ex.id)).toBe(false);
  expect(p.inventory).toEqual({ ferrite_ore: 30, extractor: 1 });
});

test("item ids from the network are checked: prototype keys and unknown items do nothing", () => {
  const { build, p } = buildRig({ logs: 5 });
  const gen = build.machines.add("generator", 1, 0, 0, 30, null);
  for (const item of ["toString", "__proto__", "constructor", "nope", 7]) {
    expect(() => build.handle(p, { t: "build", item, x: 3, z: 3, rot: 0 } as never)).not.toThrow();
    expect(() => build.handle(p, { t: "machine", id: gen.id, op: "fuel", item } as never)).not.toThrow();
    expect(() => build.handle(p, { t: "ghost", item, x: 0, z: 0, rot: 0, ok: true } as never)).not.toThrow();
  }
  expect(build.machines.all.size).toBe(1);
  expect(gen.fuel).toEqual({});
});

test("a deposit is only remembered once it is really mined", () => {
  const world = new WorldGen(3);
  const ledger = new DepositLedger(world);
  const node = world.depositsNear(0, 0, 60)[0]!;
  const far = { state: { x: node.x + 50, y: node.y, z: node.z }, lastMineAt: -1e9 } as ServerPlayer;
  expect(ledger.strike(far, node.id, 0)).toMatchObject({ ok: false });
  expect(ledger.save()).toEqual([]);
});

test("smelters and storage keep what they hold through a save, and v1 saves still load", () => {
  const store = new RoomStore(":memory:");
  const sim = new MachineSim();
  const sm = sim.add("smelter", 0, 0, 0, 30, null);
  Object.assign(sm, {
    recipe: "ferrite_ingot",
    input: { ferrite_ore: 12 },
    output: { ferrite_ingot: 7 },
    progress: 0.5,
  });
  const st = sim.add("storage", 6, 0, 0, 30, null);
  st.items = { logs: 40, ferrite_ingot: 9 };
  const saved = sim.save();
  store.save("forja", { v: SAVE_VERSION, deposits: [], branches: [], felled: [], ...saved, players: {} });
  const back = createRoom("forja", store);
  const machines = back.join("A").last("welcome")!.machines;
  expect(machines).toEqual(JSON.parse(JSON.stringify(saved.machines)));
  back.room.dispose();

  // A save from before smelters (v1): machines lack the new fields and start empty.
  const old = { id: 1, type: "extractor" as const, x: 0, z: 0, rot: 0, hue: 30, node: 4, stored: 9, fuel: {} };
  store.save("vieja", {
    v: 1,
    deposits: [],
    branches: [],
    felled: [],
    machines: [old],
    cables: [],
    next: { machine: 2, cable: 1 },
    players: {},
  });
  const v1 = createRoom("vieja", store);
  const welcome = v1.join("A").last("welcome")!;
  expect(welcome.belts).toEqual([]);
  expect(welcome.machines[0]).toMatchObject({
    stored: 9,
    input: {},
    output: {},
    items: {},
    recipe: null,
  });
  v1.room.dispose();
  store.close();
});

test("the respirator a player wears survives leaving and a save in SQLite (v5); older saves load with nothing worn", () => {
  const store = new RoomStore(":memory:");
  const blank = { deposits: [], branches: [], felled: [], machines: [], cables: [], next: { machine: 1, cable: 1 } };
  store.save("mascara", { v: SAVE_VERSION, ...blank, players: { Ana: { respirator: 1, coal: 4 } } });
  const first = createRoom("mascara", store);
  const ana = first.join("Ana");
  expect(ana.last("welcome")?.gear).toEqual({ face: null, back: null, hands: null });
  first.send(ana, { t: "equip", item: "respirator" });
  expect([ana.last("gear")?.gear, ana.inventory()]).toEqual([
    { face: "respirator", back: null, hands: null },
    { coal: 4 },
  ]);
  first.leave(ana);
  first.room.save();
  first.room.dispose();
  expect(store.load("mascara")?.gear).toEqual({ [testKey("Ana")]: { face: "respirator", back: null, hands: null } });
  const second = createRoom("mascara", store);
  const back = second.join("Ana");
  expect([back.last("welcome")?.gear, back.last("welcome")?.inventory]).toEqual([
    { face: "respirator", back: null, hands: null },
    { coal: 4 },
  ]);
  second.send(back, { t: "unequip", slot: "face" });
  expect(back.inventory()).toEqual({ coal: 4, respirator: 1 });
  second.room.dispose();
  // A v4 save has no gear at all; a made-up item in a saved slot is dropped.
  store.save("antes", { v: 4, ...blank, players: { Ana: {} }, gear: { Beto: { face: "coal", back: null } } });
  const old = createRoom("antes", store);
  expect([old.join("Ana").last("welcome")?.gear, old.join("Beto").last("welcome")?.gear]).toEqual([
    { face: null, back: null, hands: null },
    { face: null, back: null, hands: null },
  ]);
  old.room.dispose();
  store.close();
});
