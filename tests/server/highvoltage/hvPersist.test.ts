import { expect, test } from "bun:test";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { LOADABLE_VERSIONS, SAVE_VERSION } from "../../../src/server/persist/roomSave";
import type { GearState } from "../../../src/shared/net/protocol";
import { createRoom, testKey } from "../../support/roomHarness";

const blank = { deposits: [], branches: [], felled: [], cables: [], next: { machine: 9, cable: 1 } };
const machine = (id: number, type: "extractor" | "power_tower" | "assembler", x: number) =>
  ({ id, type, x, z: 0, rot: 0, hue: 0, node: type === "extractor" ? 1 : null }) as const;

test("paused machines, towers and the zipline in the hands survive SQLite (v11)", () => {
  expect(SAVE_VERSION).toBeGreaterThanOrEqual(11);
  const store = new RoomStore(":memory:");
  const machines = [{ ...machine(1, "extractor", 0), standby: true }, machine(2, "power_tower", 40)];
  store.save("pausa", { v: SAVE_VERSION, ...blank, machines, players: { Ana: { zipline: 1 } } });
  const first = createRoom("pausa", store);
  const ana = first.join("Ana");
  const welcome = ana.last("welcome");
  expect(welcome?.machines.map((m) => [m.type, m.standby])).toEqual([
    ["extractor", true],
    ["power_tower", undefined],
  ]);
  first.send(ana, { t: "equip", item: "zipline" });
  first.leave(ana);
  first.room.save();
  first.room.dispose();
  const saved = store.load("pausa");
  expect([saved?.v, saved?.gear?.[testKey("Ana")], saved?.machines.map((m) => m.standby)]).toEqual([
    SAVE_VERSION,
    { face: null, back: null, hands: "zipline" },
    [true, undefined],
  ]);
  const back = createRoom("pausa", store);
  expect(back.join("Ana").last("welcome")?.gear).toEqual({ face: null, back: null, hands: "zipline" });
  back.room.dispose();
  store.close();
});

test("saves from v1 to v10 still load: nothing paused, empty hands", () => {
  expect(LOADABLE_VERSIONS.slice(0, 11)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  const store = new RoomStore(":memory:");
  for (const v of [1, 5, 9, 10]) {
    const worn: Partial<GearState> = { face: "respirator", ...(v >= 9 ? { back: "jetpack" as const } : {}) };
    const gear = v >= 5 ? { Ana: worn } : undefined;
    store.save(`vieja${v}`, { v, ...blank, machines: [machine(1, "assembler", 0)], players: { Ana: {} }, gear });
    const back = createRoom(`vieja${v}`, store);
    const welcome = back.join("Ana").last("welcome");
    expect([welcome?.machines[0]?.standby, welcome?.gear.hands]).toEqual([undefined, null]);
    expect(welcome?.gear.face).toBe(v >= 5 ? "respirator" : null);
    back.room.dispose();
  }
  store.close();
});
