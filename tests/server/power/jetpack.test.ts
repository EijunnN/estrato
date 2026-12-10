import { expect, test } from "bun:test";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { SAVE_VERSION } from "../../../src/server/persist/roomSave";
import { playerFlags } from "../../../src/server/state/players";
import { DayClock } from "../../../src/server/world/DayClock";
import { POWER } from "../../../src/shared/data/constants";
import { ITEMS } from "../../../src/shared/data/items";
import { PlayerFlags, type ServerMsg } from "../../../src/shared/net/protocol";
import { DAY_START, DAY_SYNC } from "../../../src/shared/world/dayCycle";
import { createRoom, testKey } from "../../support/roomHarness";

const blank = { deposits: [], branches: [], felled: [], machines: [], cables: [], next: { machine: 1, cable: 1 } };

test("the jetpack goes on the back, next to the respirator; each slot comes off on its own", () => {
  expect(ITEMS.jetpack.slot).toBe("back");
  const store = new RoomStore(":memory:");
  store.save("hangar", { v: SAVE_VERSION, ...blank, players: { Ana: { jetpack: 1, respirator: 1 } } });
  const { room, join, send } = createRoom("hangar", store);
  const ana = join("Ana");
  expect(ana.last("welcome")?.gear).toEqual({ face: null, back: null, hands: null });
  send(ana, { t: "equip", item: "jetpack" });
  send(ana, { t: "equip", item: "respirator" });
  expect([ana.last("gear")?.gear, ana.inventory()]).toEqual([{ face: "respirator", back: "jetpack", hands: null }, {}]);
  send(ana, { t: "unequip", slot: "back" });
  expect([ana.last("gear")?.gear, ana.inventory()]).toEqual([
    { face: "respirator", back: null, hands: null },
    { jetpack: 1 },
  ]);
  send(ana, { t: "unequip", slot: "hands" }); // nothing in the hands: no change
  send(ana, { t: "equip", item: "coal" }); // not gear: ignored
  expect(ana.last("gear")?.gear).toEqual({ face: "respirator", back: null, hands: null });
  room.dispose();
  store.close();
});

test("teammates see the jetpack, and its flame only while its wearer fires it", () => {
  const state = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, flags: PlayerFlags.Thrusting | PlayerFlags.Masked };
  const bare = playerFlags({ gear: { face: null, back: null, hands: null }, state });
  expect(bare & (PlayerFlags.Thrusting | PlayerFlags.Jetpack | PlayerFlags.Masked)).toBe(0); // claims dropped
  const flying = playerFlags({ gear: { face: null, back: "jetpack", hands: null }, state });
  expect(flying & (PlayerFlags.Jetpack | PlayerFlags.Thrusting)).toBe(PlayerFlags.Jetpack | PlayerFlags.Thrusting);
  const resting = playerFlags({
    gear: { face: "respirator", back: "jetpack", hands: null },
    state: { ...state, flags: 0 },
  });
  expect(resting).toBe(PlayerFlags.Jetpack | PlayerFlags.Masked);
});

test("the hour, the jetpack worn and what batteries hold survive a save in SQLite (v9)", () => {
  const store = new RoomStore(":memory:");
  const battery = { id: 1, type: "battery", x: 0, z: 0, rot: 0, hue: 0, node: null, charge: 42.5 } as const;
  store.save("noche", { v: SAVE_VERSION, ...blank, machines: [battery], players: { Ana: { jetpack: 1 } }, day: 0.7 });
  const first = createRoom("noche", store);
  const ana = first.join("Ana");
  const welcome = ana.last("welcome");
  expect([welcome?.day, welcome?.machines[0]?.charge]).toEqual([0.7, 42.5]);
  first.send(ana, { t: "equip", item: "jetpack" });
  first.leave(ana);
  first.room.save();
  first.room.dispose();
  const saved = store.load("noche");
  expect([saved?.v, saved?.gear?.[testKey("Ana")], saved?.machines[0]?.charge]).toEqual([
    SAVE_VERSION,
    { face: null, back: "jetpack", hands: null },
    42.5,
  ]);
  expect(saved?.day).toBeCloseTo(0.7, 2);
  const back = createRoom("noche", store).join("Ana");
  expect(back.last("welcome")?.gear).toEqual({ face: null, back: "jetpack", hands: null });
  store.close();
});

test("saves from v1 to v8 still load: in the morning, nothing on the back, batteries empty", () => {
  const store = new RoomStore(":memory:");
  for (const v of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const machines = [{ id: 1, type: "generator", x: 0, z: 0, rot: 0, hue: 0, node: null }] as const;
    const gear = v >= 5 ? { Ana: { face: "respirator" as const } } : undefined;
    store.save(`v${v}`, { v, ...blank, machines: [...machines], players: { Ana: {} }, ...(gear ? { gear } : {}) });
    const { room, join } = createRoom(`v${v}`, store);
    const w = join("Ana").last("welcome");
    expect([v, w?.day, w?.gear.back, w?.gear.face, w?.machines.length]).toEqual([
      v,
      DAY_START,
      null,
      v >= 5 ? "respirator" : null,
      1,
    ]);
    room.dispose();
  }
  store.close();
});

test("the room's clock runs on the server and is resent every 30 s", () => {
  const clock = new DayClock();
  const sent: ServerMsg[] = [];
  for (let t = 0; t < DAY_SYNC * 2 + 0.01; t += 0.05) clock.tick(0.05, (m) => sent.push(m));
  expect(sent.length).toBe(2);
  const last = sent[1];
  expect(last?.t === "day" && Math.abs(last.time - clock.time) < 1e-3).toBe(true);
  expect(clock.time).toBeGreaterThan(DAY_START);
  clock.load("tarde");
  expect(clock.time).toBe(DAY_START);
  clock.load(0.25);
  expect(clock.sun()).toBe(1);
  expect(POWER.BATTERY_MJ).toBe(60);
});
