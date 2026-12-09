import { expect, test } from "bun:test";
import { apiRoutes, type RoomListing, roomListing } from "../../../src/server/http/api";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import type { RoomSave } from "../../../src/server/persist/roomSave";

const machine = (id: number) => ({ id, type: "smelter", x: id * 10, z: 0, rot: 0, hue: 0, node: null });
/** A minimal save as JSON would give it back (only what the listing reads). */
const save = (v: number, more: object): RoomSave =>
  JSON.parse(JSON.stringify({ v, deposits: [], branches: [], felled: [], cables: [], players: {}, ...more }));

function store() {
  const s = new RoomStore(":memory:");
  const tech = (sandbox: boolean) => ({ sandbox, active: null, unlocked: [], progress: {} });
  const campaign = (phase: number, completed = false) => ({ phase, done: [], cargo: {}, flags: [], completed });
  s.save("vieja", save(14, { machines: [machine(1)] })); // before the campaign
  Bun.sleepSync(3);
  s.save(
    "libre",
    save(16, { machines: [machine(1), machine(2), machine(3)], tech: tech(true), campaign: campaign(1) }),
  );
  Bun.sleepSync(3);
  s.save("orbita", save(16, { machines: [machine(1), machine(2)], tech: tech(false), campaign: campaign(3) }));
  Bun.sleepSync(3);
  s.save("hecha", save(16, { machines: [], tech: tech(false), campaign: campaign(4, true) }));
  return s;
}

test("RoomStore.list(): saved rooms, newest first, with their phase or free mode and how many machines", () => {
  const s = store();
  const list = s.list();
  expect(list.map(({ savedAt, ...r }) => r)).toEqual([
    { room: "hecha", phase: 4, completed: true, sandbox: false, machines: 0 },
    { room: "orbita", phase: 3, completed: false, sandbox: false, machines: 2 },
    { room: "libre", phase: null, completed: false, sandbox: true, machines: 3 },
    { room: "vieja", phase: null, completed: false, sandbox: false, machines: 1 },
  ]);
  expect(list.every((r, i) => i === 0 || r.savedAt <= list[i - 1]!.savedAt)).toBe(true);
  expect(s.list(2).length).toBe(2);
  s.close();
});

test("the listing puts open rooms (with players online) first and each room once", () => {
  const s = store();
  const rows = roomListing(
    [
      { room: "orbita", players: 2 },
      { room: "nueva", players: 1 },
    ],
    s,
  );
  expect(rows.map((r) => [r.room, r.players, r.online, r.saved?.phase ?? null])).toEqual([
    ["orbita", 2, true, 3],
    ["nueva", 1, true, null],
    ["hecha", 0, false, 4],
    ["libre", 0, false, null],
    ["vieja", 0, false, null],
  ]);
  expect(roomListing([], null)).toEqual([]);
  s.close();
});

test("GET /api/rooms answers with the saved rooms and who is online", async () => {
  const s = store();
  const server = Bun.serve({ port: 0, routes: apiRoutes({ stats: () => [{ room: "libre", players: 3 }] }, s) });
  try {
    const rows = (await (await fetch(new URL("/api/rooms", server.url))).json()) as RoomListing[];
    expect(rows[0]).toMatchObject({ room: "libre", players: 3, online: true, saved: { sandbox: true, machines: 3 } });
    expect(rows.map((r) => r.room).sort()).toEqual(["hecha", "libre", "orbita", "vieja"]);
  } finally {
    server.stop(true);
    s.close();
  }
});
