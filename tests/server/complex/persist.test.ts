import { expect, test } from "bun:test";
import { Industry } from "../../../src/server/industry/Industry";
import { MachineSim } from "../../../src/server/machines/MachineSim";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { LOADABLE_VERSIONS, type RoomSave, SAVE_VERSION } from "../../../src/server/persist/roomSave";
import { contract, PETRO_STEP } from "../../../src/shared/industry/contracts";
import { createRoom } from "../../support/roomHarness";

/** A refinery corner as saved: a rich well, a tower mid-cycle, a locked tank with its alarm, a valve and their pipes. */
type Saved = ReturnType<MachineSim["save"]>["machines"];
function corner(v: number, spoil: (list: Saved, ids: Record<string, { id: number }>) => void = () => {}) {
  const sim = new MachineSim();
  const well = sim.add("oil_pump", 0, 0, 0, 30, null);
  const tower = sim.add("distiller", 20, 0, 0, 30, null);
  const tank = sim.add("tank2", 40, 0, 0, 30, null);
  const valve = sim.add("flow_valve", 32, 6, 0, 30, null);
  const cracker = sim.add("cracker", 60, 0, 0, 30, null);
  const gen = sim.add("fuel_gen", 80, 0, 0, 30, null);
  Object.assign(well, { rich: 1.5, water: 22, fluid: "crude" });
  Object.assign(tower, { fluids: { crude: 50, heavy_oil: 240, naphtha: 6 }, progress: 0.4 });
  Object.assign(tank, { water: 7000, fluid: "heavy_oil", lock: "heavy_oil", alarm: [0.1, 0.9] });
  Object.assign(valve, { limit: 240 });
  Object.assign(cracker, { recipe: "crack_catalytic", input: { catalyst: 3 }, fluids: { water: 12 } });
  Object.assign(gen, { fluids: { fuel: 90 }, burn: 4.5, fluid: "fuel" });
  const m = sim.save();
  const ids = { well, tower, tank, valve, cracker, gen };
  spoil(m.machines, ids);
  const pipes = [
    { id: 1, a: well.id, b: tower.id, bSlot: 0, length: 14, cost: 7, flow: 0, grade: 2 as const },
    { id: 2, a: tower.id, aSlot: 2, b: valve.id, bSlot: 0, length: 12, cost: 6, flow: 0 },
    { id: 3, a: valve.id, aSlot: 1, b: tank.id, bSlot: 0, length: 9, cost: 5, flow: 0 },
  ];
  const save = {
    v,
    deposits: [],
    branches: [],
    felled: [],
    players: {},
    ...m,
    belts: [],
    pipes,
  } as unknown as RoomSave;
  save.next = { ...m.next, belt: 1, pipe: 4 };
  return { save, ids };
}

test("saves are v26: wells, plants, tanks, valves and their circuits come back exactly as they were", () => {
  expect([SAVE_VERSION, LOADABLE_VERSIONS.at(-1), LOADABLE_VERSIONS.length]).toEqual([26, 26, 26]);
  const store = new RoomStore(":memory:");
  const { save, ids } = corner(SAVE_VERSION);
  store.save("refino", save);
  const room = createRoom("refino", store);
  const w = room.join("Ana").last("welcome")!;
  const get = (m: { id: number }) => w.machines.find((x) => x.id === m.id);
  expect(get(ids.well)).toMatchObject({ rich: 1.5, water: 22, fluid: "crude" });
  expect(get(ids.tower)).toMatchObject({ fluids: { crude: 50, heavy_oil: 240, naphtha: 6 }, progress: 0.4 });
  expect(get(ids.tank)).toMatchObject({ water: 7000, fluid: "heavy_oil", lock: "heavy_oil", alarm: [0.1, 0.9] });
  expect(get(ids.valve)?.limit).toBe(240);
  expect(get(ids.cracker)).toMatchObject({ recipe: "crack_catalytic", input: { catalyst: 3 }, fluids: { water: 12 } });
  expect(get(ids.gen)).toMatchObject({ fluids: { fuel: 90 }, burn: 4.5 });
  expect(w.pipes.map((p) => [p.aSlot, p.bSlot, p.grade])).toEqual([
    [undefined, 0, 2],
    [2, 0, undefined],
    [1, 0, undefined],
  ]);
  room.room.save();
  room.room.dispose();
  const again = store.load("refino")!;
  expect(again.v).toBe(26);
  // Saving and loading twice changes nothing: not a litre appears or goes.
  const litres = (s: RoomSave) =>
    s.machines.map((m) => [m.water ?? 0, ...Object.values(m.fluids ?? {})].reduce((a, b) => a + (b ?? 0), 0));
  expect(litres(again)).toEqual(litres(save));
  store.close();
});

test("a damaged or edited save cannot slip in fluids, limits or riches that do not exist", () => {
  const store = new RoomStore(":memory:");
  const { save, ids } = corner(SAVE_VERSION, (list, ids) => {
    const by = (id: number) => list.find((m) => m.id === id) as object;
    Object.assign(by(ids.tower!.id), { fluids: { lava: 5, crude: -3, naphtha: 1e12, gas: "x" }, recipe: "crack" });
    Object.assign(by(ids.tank!.id), { lock: "plasma", alarm: [2, 0], water: 1e12, fluid: "mud" });
    Object.assign(by(ids.valve!.id), { limit: 77, fluids: { water: 9 }, rich: 9 });
    Object.assign(by(ids.well!.id), { rich: 50, lock: "water" });
    Object.assign(by(ids.gen!.id), { limit: 300, alarm: [0, 1] });
  });
  store.save("roto", save);
  const w = createRoom("roto", store).join("Ana").last("welcome")!;
  const get = (m: { id: number }) => w.machines.find((x) => x.id === m.id)!;
  expect(get(ids.tower).fluids).toEqual({ naphtha: 960 }); // four tanks' worth at most, the rest dropped
  expect(get(ids.tower).recipe).toBeNull(); // a cracker's recipe is not a tower's
  expect(get(ids.tank)).toMatchObject({ water: 12_000, fluid: null });
  expect([get(ids.tank).lock, get(ids.tank).alarm]).toEqual([undefined, undefined]);
  expect([get(ids.valve).limit, get(ids.valve).fluids, get(ids.valve).rich]).toEqual([undefined, undefined, undefined]);
  expect([get(ids.well).rich, get(ids.well).lock]).toEqual([1, undefined]);
  expect([get(ids.gen).limit, get(ids.gen).alarm]).toEqual([undefined, undefined]);
  store.close();
});

test("a v24 colony keeps its place in the industrial list: the new project never undoes a certified one", () => {
  const at = (step: number, version: number, more: object = {}) => {
    const i = new Industry();
    i.load({ step, ...more }, 0, version);
    return i.save();
  };
  // Before v25 step 2 was the fusion project: it still is, one place further on, with what was paid for it.
  expect(contract(PETRO_STEP).name).toBe("industry.petro");
  const paid = { active: true, cargo: { orbital_module: 12 } };
  expect(at(2, 24, paid)).toMatchObject({ step: 3, active: true, cargo: { orbital_module: 12 } });
  expect(contract(at(2, 24).step).name).toBe("industry.fusion");
  expect([at(4, 24).step, at(5, 24).step, at(9, 24).step]).toEqual([6, 7, 11]);
  // Colonies that had not reached it meet the petrochemical complex in its turn.
  expect([at(0, 24).step, at(1, 24).step]).toEqual([0, 1]);
  // And a v25 save means what it says.
  expect([at(2, 25).step, at(3, 25).step]).toEqual([2, 3]);
  // Through a room: a v24 save with step 2 loads as fusion, and is written back as v26 without moving again.
  const store = new RoomStore(":memory:");
  const { save } = corner(24);
  save.industry = { ...at(2, 25), step: 2 };
  store.save("vieja", save);
  const room = createRoom("vieja", store);
  expect(room.join("Ana").last("welcome")?.industry?.step).toBe(3);
  room.room.save();
  room.room.dispose();
  expect(store.load("vieja")).toMatchObject({ v: 26, industry: { step: 3 } });
  expect(createRoom("vieja", store).join("Ana").last("welcome")?.industry?.step).toBe(3);
  store.close();
});
