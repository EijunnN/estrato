import { expect, test } from "bun:test";
import { bulk } from "../../src/server/control/bulk";
import { RoomStore } from "../../src/server/persist/RoomStore";
import type { RoomSave } from "../../src/server/persist/roomSave";
import { WorldGen } from "../../src/shared/world/worldgen";
import { buildRig } from "../support/buildRig";
import { createRoom, testKey } from "../support/roomHarness";

const base: RoomSave = {
  v: 23,
  deposits: [],
  branches: [],
  felled: [],
  machines: [],
  cables: [],
  next: { machine: 1, cable: 1 },
  players: { [testKey("Ana")]: { rover: 1, coal: 800, logs: 10 } },
};
test("all legacy room versions start without pins, SQLite persists shared markers", () => {
  const db = new RoomStore(":memory:");
  for (let v = 1; v <= 23; v++) {
    db.save("legacy", { ...base, v });
    const a = createRoom("legacy", db);
    expect(a.join("Eli").last("welcome")?.pins).toEqual([]);
    a.room.dispose();
  }
  const a = createRoom("team", db),
    ana = a.join("Ana"),
    eli = a.join("Eli");
  const msg = { t: "pin_add", name: "Lago", x: 8, z: 1, color: 2 };
  for (const bad of [
    { ...msg, name: " " },
    { ...msg, color: -1 },
    { ...msg, x: null },
    { ...msg, name: "x".repeat(23) },
  ])
    a.send(ana, bad);
  a.send(ana, msg);
  const list = eli.last("pins")!.list;
  expect(list).toHaveLength(1);
  expect(list[0].name).toBe("Lago");
  a.room.save();
  a.room.dispose();
  const b = createRoom("team", db),
    p = b.join("Eli");
  expect(p.last("welcome")?.pins).toEqual(list);
  b.send(p, { t: "pin_remove", id: list[0].id });
  expect(p.last("pins")?.list).toEqual([]);
  b.room.save();
  b.room.dispose();
  expect(db.load("team")?.pins).toEqual([]);
  db.close();
});
test("bulk operations use only existing stacks and preserve overflow", () => {
  const box = { coal: 598, logs: 0 },
    inv = { coal: 998, logs: 1 };
  expect(bulk(inv, box, 600, "same")).toBe(true);
  expect(box).toEqual({ coal: 600, logs: 0 });
  expect(bulk(inv, box, 600, "same")).toBe(false);
  expect(inv).toEqual({ coal: 996, logs: 1 });
  expect(bulk(inv, box, 600, "collect")).toBe(true);
  expect(inv.coal).toBe(999);
  expect(box.coal).toBe(597);
  expect(bulk(inv, box, 600, "collect")).toBe(false);
  expect(box.coal).toBe(597);
});
test("storage validates range, type and one-click transfers", () => {
  const { build, p } = buildRig({ coal: 40, logs: 4 });
  const m = build.machines.add("storage", 1, 0, 0, 0, null);
  m.items.coal = 1;
  const send = (op: "same" | "collect") => build.handle(p, { t: "machine", id: m.id, op });
  p.state.x = 40;
  send("same");
  expect(m.items.coal).toBe(1);
  p.state.x = 0;
  send("same");
  expect(m.items.coal).toBe(41);
  expect(p.inventory.logs).toBe(4);
  send("collect");
  expect(p.inventory.coal).toBe(41);
  expect(m.items.coal).toBe(0);
});
test("rover bulk transfer syncs peers and honors trunk capacity", () => {
  const db = new RoomStore(":memory:");
  db.save("cargo", base);
  const r = createRoom("cargo", db),
    a = r.join("Ana"),
    b = r.join("Eli");
  r.moveTo(a, new WorldGen(r.room.seed), 0, 2.6);
  r.send(a, { t: "rover_place", x: 0, z: 0, yaw: 0 });
  r.send(a, { t: "rover_op", id: 1, op: "store", item: "coal", count: 1 });
  r.send(a, { t: "rover_op", id: 1, op: "same" });
  expect(b.last("rovers")?.list[0].trunk).toEqual({ coal: 600 });
  expect(a.inventory().logs).toBe(10);
  r.send(a, { t: "rover_op", id: 1, op: "collect" });
  expect(a.inventory().coal).toBe(800);
  r.room.dispose();
  db.close();
});
