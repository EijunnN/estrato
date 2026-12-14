import { expect, test } from "bun:test";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { SAVE_VERSION } from "../../../src/server/persist/roomSave";
import { pieceTop, STRUCTURE, type StructureState, type StructureType } from "../../../src/shared/data/structures";
import { restsOn, snapStructure } from "../../../src/shared/rules/structures";
import { WALKWAY_ALONE } from "../../../src/shared/structures/walkway";
import { planRow, rowAims } from "../../../src/shared/structures/zoop";
import { roomSeed } from "../../../src/shared/util/math";
import { WorldGen } from "../../../src/shared/world/worldgen";
import { createRoom } from "../../support/roomHarness";

const world = new WorldGen(5);
const H = Math.round(world.height(0, 0) * 4) / 4 + 0.25;
const F: StructureState = { id: 1, type: "foundation", x: 0, y: H, z: 0, rot: 0 };
let next = 2;
const snap = (type: StructureType, list: StructureState[], x: number, y: number, z: number, rot = 0) =>
  snapStructure(world, { type, x, y, z, rot, from: { x, z }, structures: list, machines: [], felled: () => true });
const add = (list: StructureState[], type: StructureType, at: ReturnType<typeof snap>) => {
  if (!at.ok) throw new Error(at.reason);
  const s: StructureState = { id: next++, type, x: at.x, y: at.y, z: at.z, rot: at.rot };
  list.push(s);
  return s;
};

test("door and window walls snap like walls (foundation edges, stacked) and share no spot with another wall", () => {
  const list = [F];
  const door = add(list, "door_wall", snap("door_wall", list, 0.4, H + 1.5, 4.3));
  expect([door.x, door.y, door.z]).toEqual([0, H, 4]);
  const glass = add(list, "window_wall", snap("window_wall", list, 4.2, H + 2, 0.5));
  expect([glass.x, glass.y, glass.z]).toEqual([4, H, 0]);
  // The door's spot is taken: a wall aimed there goes on top of it instead.
  expect(snap("wall", list, 0.2, H + 1, 4.1)).toMatchObject({ ok: true, y: H + 4 });
  const over = add(list, "window_wall", snap("window_wall", list, 0, H + 6, 4.2));
  expect([over.y, restsOn(over, door), restsOn(door, F)]).toEqual([H + 4, true, true]);
  expect(snap("door_wall", [], 30, H, 30)).toMatchObject({
    ok: false,
    reason: "Los muros van sobre el borde de un cimiento",
  });
});

test("walkways run out from a foundation's edge, past a ramp's ends, along wall tops and on from each other", () => {
  const list = [F];
  const out = add(list, "walkway", snap("walkway", list, 9, H, 0.4));
  expect([out.x, out.y, out.z]).toEqual([8, H, 0]); // from the +X edge, 8 m long out to x = 12
  expect(pieceTop(out, 11.9, 1.2)).toBe(H);
  expect(pieceTop(out, 8, 1.4)).toBeNull(); // 2.5 m wide
  const on = add(list, "walkway", snap("walkway", list, 17, H, 0));
  expect([on.x, on.z, on.rot]).toEqual([16, 0, out.rot]);
  const wall = add(list, "wall", snap("wall", list, 0.3, H + 1, -4.2));
  const top = add(list, "walkway", snap("walkway", list, 0.5, H + 4.2, -4));
  expect([top.x, top.y, top.z, Math.abs(Math.cos(top.rot))]).toEqual([0, H + 4, -4, expect.closeTo(0, 5)]);
  expect([restsOn(top, wall), restsOn(out, F), restsOn(on, F)]).toEqual([true, true, false]);
  const ramp: StructureState = { id: 90, type: "ramp", x: 40, y: H, z: 0, rot: 0 };
  expect(snap("walkway", [ramp], 40, H + 2, 8.5)).toMatchObject({ ok: true, x: 40, y: H + 2, z: 8 });
  expect(snap("walkway", [ramp], 40.4, H, -8.6)).toMatchObject({ ok: true, x: 40, y: H, z: -8 });
  expect(snap("walkway", [], 60, H, 60)).toMatchObject({ ok: false, reason: WALKWAY_ALONE() });
});

test("two walkways on the walls of one corner meet without clashing, but never lie across each other", () => {
  const list = [F];
  const a = add(list, "wall", snap("wall", list, 0, H + 1, -4.2));
  const b = add(list, "wall", snap("wall", list, 4.2, H + 1, 0));
  add(list, "walkway", snap("walkway", list, a.x, H + 4, a.z));
  expect(snap("walkway", list, b.x, H + 4, b.z)).toMatchObject({ ok: true, x: 4, z: 0 });
  const cross: StructureState = { id: 99, type: "walkway", x: 20, y: H, z: 0, rot: 0 };
  expect(snap("walkway", [cross], 20, H, 8)).toMatchObject({ ok: true }); // in line: fine
  expect(snap("foundation", [F, { ...cross, x: 8, z: 0, rot: Math.PI / 2 }], 8.5, H, 0.3)).toMatchObject({ ok: false });
});

test("Zoop lays a row of door walls along an edge and a walkway row along its length", () => {
  const floor: StructureState[] = [0, 8, 16].map((x, i) => ({
    id: 200 + i,
    type: "foundation",
    x,
    y: H,
    z: 0,
    rot: 0,
  }));
  const first = snap("door_wall", floor, 0.2, H + 1, -4.2);
  if (!first.ok) throw new Error(first.reason);
  const aims = rowAims("door_wall", first, { x: 17, y: H, z: -4 }, false);
  const doors = planRow(world, {
    type: "door_wall",
    aims,
    from: { x: 8, z: 0 },
    structures: floor,
    machines: [],
    inventory: { door_wall: 9 },
  });
  expect([doors.ok, doors.pieces.map((p) => p.at.x)]).toEqual([3, [0, 8, 16]]);
  const w0 = snap("walkway", floor, 25, H, 0.3);
  if (!w0.ok) throw new Error(w0.reason);
  const walk = rowAims("walkway", w0, { x: 50, y: H, z: 0 }, false);
  const row = planRow(world, {
    type: "walkway",
    aims: walk,
    from: { x: 30, z: 0 },
    structures: floor,
    machines: [],
    inventory: { walkway: 3 },
  });
  expect([row.ok, row.pieces.slice(0, 3).map((p) => p.at.x)]).toEqual([3, [24, 32, 40]]);
  expect(row.pieces[3]?.at).toMatchObject({ ok: false, reason: "Sin material" });
});

test("the new pieces are built in a room, kept in SQLite as v18 and loaded back", () => {
  const store = new RoomStore(":memory:");
  const w = new WorldGen(roomSeed("nave18"));
  const G = Math.round(w.height(0, 0)) + 1;
  const pieces = [
    [1, "foundation", 0, G, 0, 0],
    [2, "door_wall", 0, G, 4, 0],
    [3, "window_wall", 4, G, 0, 1],
    [4, "walkway", 0, G + 4, 4, 1],
  ];
  const save = { v: SAVE_VERSION, deposits: [], branches: [], felled: [], players: { Ana: { walkway: 2 } } };
  store.save(
    "nave18",
    JSON.parse(
      JSON.stringify({
        ...save,
        machines: [],
        cables: [],
        structures: pieces,
        next: { machine: 1, cable: 1, structure: 5 },
      }),
    ),
  );
  const back = createRoom("nave18", store, {});
  const ana = back.join("Ana");
  expect(ana.last("welcome")?.structures.map((s) => [s.id, s.type, s.y])).toEqual([
    [1, "foundation", G],
    [2, "door_wall", G],
    [3, "window_wall", G],
    [4, "walkway", G + 4],
  ]);
  back.moveTo(ana, w, 2, 6);
  back.send(ana, { t: "structure", type: "walkway", x: 0.3, y: G + 4, z: 12.2, rot: Math.PI / 2 });
  expect(ana.last("structured")).toEqual({ t: "structured", ok: true });
  back.send(ana, { t: "unstructure", id: 2 });
  expect(ana.last("structured")).toMatchObject({ ok: false, reason: "Hay una pasarela encima" });
  back.room.save();
  const saved = store.load("nave18");
  expect(saved?.v).toBeGreaterThanOrEqual(18);
  expect([saved?.v, saved?.structures?.map((s) => s[1])]).toEqual([
    SAVE_VERSION,
    ["foundation", "door_wall", "window_wall", "walkway", "walkway"],
  ]);
  back.room.dispose();
  expect(STRUCTURE.WALKWAY_W).toBe(2.5);
});
