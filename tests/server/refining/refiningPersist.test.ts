import { expect, test } from "bun:test";
import { MachineSim } from "../../../src/server/machines/MachineSim";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { LOADABLE_VERSIONS, SAVE_VERSION } from "../../../src/server/persist/roomSave";
import { createRoom } from "../../support/roomHarness";

/** A v13 room: a gas line from a collector through a tank to a refinery making polymer, and a reactor. */
function save(v: number) {
  const sim = new MachineSim();
  const col = sim.add("gas_collector", 0, 0, 0, 30, null);
  const tank = sim.add("fluid_tank", 12, 0, 0, 30, null);
  const ref = sim.add("refinery", 26, 0, 0, 30, null);
  const re = sim.add("reactor", 50, 0, 0, 30, null);
  Object.assign(col, { water: 18 });
  Object.assign(tank, { water: 140, fluid: "gas" });
  Object.assign(ref, { recipe: "polymer", fluid: "gas", water: 9, input: { coal: 12 }, output: { polymer: 6 } });
  Object.assign(re, { water: 41, fuel: { fuel_rod: 3 }, burn: 1800 });
  const pipes = [
    { id: 1, a: col.id, b: tank.id, length: 10, cost: 5, flow: 2, fluid: "gas" as const },
    { id: 2, a: tank.id, b: ref.id, length: 12, cost: 6, flow: 1, fluid: "gas" as const },
  ];
  const m = sim.save();
  const base = { v, deposits: [], branches: [], felled: [], players: {}, ...m, belts: [] };
  return { save: { ...base, pipes, next: { ...m.next, belt: 1, pipe: 3 } }, ids: { col, tank, ref, re } };
}

test("tanks, refineries, reactors and gas pipes survive SQLite as v13", () => {
  const store = new RoomStore(":memory:");
  const { save: s, ids } = save(SAVE_VERSION);
  store.save("quimica", s);
  const back = createRoom("quimica", store);
  const w = back.join("A").last("welcome")!;
  const get = (id: number) => w.machines.find((x) => x.id === id);
  expect([get(ids.tank.id)?.fluid, get(ids.tank.id)?.water]).toEqual(["gas", 140]);
  expect(get(ids.ref.id)).toMatchObject({ recipe: "polymer", fluid: "gas", water: 9, output: { polymer: 6 } });
  expect(get(ids.re.id)).toMatchObject({ water: 41, fuel: { fuel_rod: 3 }, burn: 1800 });
  expect(w.pipes.map((p) => p.fluid)).toEqual(["gas", "gas"]);
  back.room.save();
  const again = store.load("quimica");
  expect([again?.v, again?.machines.find((x) => x.id === ids.tank.id)?.fluid]).toEqual([SAVE_VERSION, "gas"]);
  back.room.dispose();
  store.close();
});

test("v1–v12 saves still load: pipes without a fluid work it out", () => {
  expect(LOADABLE_VERSIONS.slice(0, 13)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
  const store = new RoomStore(":memory:");
  for (const v of [4, 12]) {
    const { save: s } = save(v);
    store.save(`old${v}`, { ...s, pipes: s.pipes.map(({ fluid: _, ...p }) => p) });
    const back = createRoom(`old${v}`, store);
    const w = back.join("A").last("welcome")!;
    expect([v, w.machines.length, w.pipes.length]).toEqual([v, 4, 2]);
    back.room.dispose();
  }
  store.close();
});
