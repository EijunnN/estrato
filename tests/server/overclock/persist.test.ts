import { expect, test } from "bun:test";
import { MachineSim } from "../../../src/server/machines/MachineSim";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { LOADABLE_VERSIONS, type RoomSave, SAVE_VERSION } from "../../../src/server/persist/roomSave";
import { createRoom } from "../../support/roomHarness";

function saved(v: number, overclock?: number, cores?: number[]) {
  const sim = new MachineSim();
  const sm = sim.add("smelter", 4, 0, 0, 30, null);
  sim.add("generator", -4, 0, 0, 30, null);
  const m = sim.save();
  const machines = m.machines.map((x) => {
    const { overclock: _, ...rest } = x;
    return x.id === sm.id && overclock !== undefined ? { ...rest, overclock } : rest;
  });
  const save = { v, deposits: [], branches: [], felled: [], players: {}, ...m, machines, ...(cores ? { cores } : {}) };
  return JSON.parse(JSON.stringify(save)) as RoomSave; // as written to disk (a stray value included)
}

test("v16 saves each machine's cores and the cores taken from the world", () => {
  expect(SAVE_VERSION).toBeGreaterThanOrEqual(16);
  const store = new RoomStore(":memory:");
  store.save("v16", saved(16, 2, [3, 1000017]));
  const { room, join } = createRoom("v16", store);
  const w = join("A").last("welcome")!;
  expect(w.cores).toEqual([3, 1000017]);
  expect(w.machines.map((m) => [m.type, m.overclock])).toEqual([
    ["smelter", 2],
    ["generator", undefined],
  ]);
  room.save();
  const back = store.load("v16")!;
  expect([back.v, back.cores, back.machines.map((m) => m.overclock)]).toEqual([
    SAVE_VERSION,
    [3, 1000017],
    [2, undefined],
  ]);
  room.dispose();
  store.close();
});

test("saves from v1 to v15 load with every core in the world and no machine overclocked", () => {
  expect(LOADABLE_VERSIONS.slice(0, 16)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
  for (const v of [1, 7, 15]) {
    const store = new RoomStore(":memory:");
    store.save("old", saved(v));
    const { room, join } = createRoom("old", store);
    const w = join("A").last("welcome")!;
    expect([w.cores, w.machines.map((m) => m.overclock)]).toEqual([[], [0, undefined]]);
    room.dispose();
    store.close();
  }
  const store = new RoomStore(":memory:");
  store.save("raro", saved(16, 7)); // a stray value never runs a machine past two cores
  const { room, join } = createRoom("raro", store);
  expect(join("A").last("welcome")!.machines[0]?.overclock).toBe(0);
  room.dispose();
  store.close();
});
