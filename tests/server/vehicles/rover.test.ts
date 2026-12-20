import { expect, test } from "bun:test";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import type { RoomSave } from "../../../src/server/persist/roomSave";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { createRoom, testKey } from "../../support/roomHarness";

const base: RoomSave = {
  v: 23,
  deposits: [],
  branches: [],
  felled: [],
  machines: [],
  cables: [],
  next: { machine: 1, cable: 1 },
  players: { [testKey("Ana")]: { rover: 1, coal: 50, logs: 999 }, [testKey("Eli")]: { logs: 999 } },
};
function setup() {
  const db = new RoomStore(":memory:"),
    name = "rover-23";
  db.save(name, base);
  const room = createRoom(name, db),
    a = room.join("Ana"),
    b = room.join("Eli");
  const w = new WorldGen(room.room.seed);
  for (const p of [a, b]) room.moveTo(p, w, 0, 2.6);
  room.send(a, { t: "rover_place", x: 0, z: 0, yaw: 0 });
  expect(a.last("rover_result")?.ok).toBeTrue();
  expect(a.inventory().rover).toBe(0);
  const state = () => b.last("rovers")!.list[0];
  return { ...room, db, name, a, b, state };
}
test("one driver, validated fuel and motion, co-op lights and horn, release and safe exit", () => {
  const { room, db, a, b, send, state, leave } = setup();
  send(a, { t: "rover_board", id: 1 });
  send(b, { t: "rover_board", id: 1 });
  expect(b.last("rover_result")?.ok).toBeFalse();
  const drive = { ...state(), t: "rover_drive", speed: 0.4, z: -0.02 };
  send(a, drive);
  expect(a.last("rover_result")?.ok).toBeFalse();
  send(a, { t: "rover_op", id: 1, op: "fuel", item: "coal", count: 10 });
  send(b, drive);
  expect(state().z).toBe(0);
  send(a, { ...drive, z: -40 });
  expect(state().z).toBe(0);
  send(a, drive);
  expect(state().fuelMJ).toBeCloseTo(120 - 0.02 * 0.075, 6);
  expect(state().fuel.coal).toBe(9);
  send(a, { t: "rover_lights", id: 1, on: true });
  send(a, { t: "rover_horn", id: 1 });
  expect(b.last("rover_horn")?.id).toBe(1);
  expect(state().lights).toBeTrue();
  leave(a);
  expect(state()).toMatchObject({ driver: null, speed: 0 });
  send(b, { t: "rover_board", id: 1 });
  expect(state().driver).toBe(b.last("welcome")!.id);
  send(b, { t: "rover_exit" });
  expect(Math.abs(b.last("rover_result")!.exit!.x)).toBeGreaterThan(1.2);
  expect(state().driver).toBeNull();
  room.dispose();
  db.close();
});
test("shared trunk clamps batches and pickup returns all stock or nothing", () => {
  const { room, db, a, b, send, state } = setup();
  const store = { t: "rover_op", id: 1, op: "store", item: "logs", count: 700 };
  send(a, store);
  expect(state().trunk.logs).toBe(600);
  send(b, { t: "rover_pickup", id: 1 });
  expect(b.last("rover_result")?.ok).toBeFalse();
  expect(a.last("rover_remove")).toBeUndefined();
  send(a, { ...store, op: "withdraw", count: 50 });
  expect(state().trunk.logs).toBe(550);
  send(b, { ...store, count: 10 });
  send(a, { t: "rover_pickup", id: 1 });
  expect(a.last("rover_result")?.ok).toBeFalse();
  send(b, { ...store, op: "withdraw", count: 10 });
  send(a, { t: "rover_pickup", id: 1 });
  expect(a.inventory()).toMatchObject({ logs: 999, rover: 1 });
  expect(b.last("rover_remove")?.id).toBe(1);
  room.dispose();
  db.close();
});
test("SQLite v23 restores vehicle and stores without restoring a driver, v1–22 load empty", () => {
  const { room, db, name, a, send } = setup();
  send(a, { t: "rover_op", op: "store", id: 1, item: "logs", count: 50 });
  send(a, { t: "rover_op", op: "fuel", id: 1, item: "coal", count: 10 });
  send(a, { t: "rover_board", id: 1 });
  send(a, { t: "rover_lights", id: 1, on: true });
  room.save();
  room.dispose();
  expect(db.load(name)?.v).toBe(26);
  const next = createRoom(name, db);
  expect(next.join("Ana").last("welcome")?.rovers?.[0]).toMatchObject({
    driver: null,
    trunk: { logs: 50 },
    fuel: { coal: 10 },
    lights: true,
    x: 0,
    z: 0,
  });
  next.room.dispose();
  for (let v = 1; v <= 22; v++) {
    db.save(name, { ...base, v });
    const r = createRoom(name, db);
    expect(r.join("Eli").last("welcome")?.rovers).toEqual([]);
    r.room.dispose();
  }
  db.close();
});
