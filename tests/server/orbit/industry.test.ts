import { expect, test } from "bun:test";
import { blankMachine } from "../../../src/server/machines/consumers";
import { build, freight, industry, rig, supply } from "../../../src/server/orbit/industry";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { initial, pilot, rocks } from "../../../src/shared/orbit/model";
import { createRoom } from "../../support/roomHarness";

test("one shipment survives SQLite restart and removing the receiver refunds only the pending quantity", () => {
  const db = new RoomStore(":memory:"),
    a = createRoom("convoy", db),
    p = a.join("Eva");
  a.send(p, { t: "orbit", op: "port" });
  const orbit = a.room.orbit,
    s = orbit.state;
  const m = orbit.factory.machines.add("storage", s.port!.x + 12, s.port!.z, 0, 0, null);
  m.items.steel_beam = 71;
  const route = { t: "orbit", op: "route", index: m.id, item: "steel_beam" };
  a.send(p, route);
  a.send(p, route);
  expect(s.routes[0]?.priority).toBe(2);
  orbit.tick(0.5);
  expect(m.items.steel_beam).toBe(11);
  expect(s.freight?.qty).toBe(60);
  a.room.save();
  a.room.dispose();
  const b = createRoom("convoy", db),
    o = b.room.orbit;
  for (let i = 0; i < 48; i++) o.tick(0.5);
  expect(o.state.stock.steel_beam).toBe(60);
  expect(o.factory.machines.all.get(m.id)?.items.steel_beam).toBe(11);
  o.state.routes[0]!.down = true;
  o.tick(0.5);
  expect(o.state.stock.steel_beam).toBe(0);
  freight(o.state, new Map(), 24, () => {});
  expect(o.state.stock.steel_beam).toBe(60);
  expect(o.state.freight).toBeUndefined();
  b.room.dispose();
  db.close();
});
test("opt-in fuel supply only draws the missing consumables", () => {
  const s = initial();
  s.port = { x: 0, y: 0, z: 0, pole: 1 };
  s.coolant = 42;
  const m = blankMachine({ type: "storage", id: 3, x: 12, z: 15, hue: 0, rot: 0, node: null });
  const all = new Map([[3, m]]);
  m.items = { fusion_cell: 21, coolant: 5 };
  expect(supply(s, all)).toBeUndefined();
  s.supply = 3;
  expect(supply(s, all)).toBe(3);
  expect(supply(s, all)).toBeUndefined();
  expect(m.items).toEqual({ fusion_cell: 11, coolant: 5 });
});
test("production from five asteroid platforms supplies every exclusive component with cooling and power", () => {
  const s = initial(),
    p = pilot(),
    belt = rocks(316);
  p.zone = "eva";
  s.stock = { heavy_frame: 10, drone: 5 };
  for (const r of belt.slice(0, 5)) {
    Object.assign(p, { x: r.x, y: r.y + r.radius + 1, z: r.z });
    expect(rig(s, p, belt, false)).toBeUndefined();
  }
  for (const [i, kind] of (
    [
      "solar",
      "solar",
      "solar",
      "radiator",
      "radiator",
      "radiator",
      "smelt",
      "refine",
      "lab",
      "lab",
      "assemble",
    ] as const
  ).entries()) {
    s.pieces.push({ x: 18, z: 6 * i - 30, kind, target: i === 9 ? 1 : 0, rot: 0, cycle: 0 });
  }
  const events = new Set<string>();
  for (let i = 0; i < 480; i++) industry(s, 0.5, belt, (d) => events.add(d));
  expect(s.stock.singular_sensor).toBeGreaterThan(0);
  expect(s.stock.dark_core).toBeGreaterThan(0);
  expect(s.heat).toBeLessThan(100);
  expect(events.has("spacework")).toBeTrue();
});
test("orbital plans charge only on success and reject non-grid, reserved, overlapping or distant positions", () => {
  const s = initial(),
    p = pilot();
  p.x = 12;
  s.stock.steel_beam = 6;
  const place = (x: number, op: "build" | "copy" | "paste" = "build") =>
    build(s, p, { t: "orbit", kind: "deck", op, point: { x, z: 0, y: 0 } }, false);
  for (const x of [12, 19, 42]) expect(place(x)).toBeString();
  expect(place(18)).toBeUndefined();
  place(18, "copy");
  expect(place(18, "paste")).toBeString();
  expect(s.stock.steel_beam).toBe(4);
  expect(place(24, "paste")).toBeUndefined();
  expect(s.stock.steel_beam).toBe(2);
  expect(s.pieces).toHaveLength(2);
});
