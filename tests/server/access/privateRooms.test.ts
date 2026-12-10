import { expect, test } from "bun:test";
import { REFUSED } from "../../../src/server/access/RoomGate";
import { apiRoutes, type RoomListing } from "../../../src/server/http/api";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { RoomManager } from "../../../src/server/RoomManager";
import { createRoom, FakeBus, FakeSocket, testToken } from "../../support/roomHarness";

/** A RoomManager on a fake server, and a way to connect and say hello to one of its rooms. */
function server(store: RoomStore) {
  const bus = new FakeBus();
  const rooms = new RoomManager(store);
  rooms.attach(bus);
  const connect = (room: string, name: string, extra: object = {}) => {
    const ws = new FakeSocket(bus);
    ws.data = { room, playerId: 0 };
    rooms.open(ws);
    rooms.message(ws, JSON.stringify({ t: "hello", name, hue: 0, token: testToken(name), ...extra }));
    return ws;
  };
  const listed = async () => {
    const res = await apiRoutes(rooms, store)["/api/rooms"]();
    return ((await res.json()) as RoomListing[]).map((r) => r.room).sort();
  };
  return { rooms, connect, listed };
}

test("private rooms stay off /api/rooms, open or saved; public ones are listed", async () => {
  const store = new RoomStore(":memory:");
  const { rooms, connect, listed } = server(store);
  const pub = connect("plaza", "Ana");
  const hidden = connect("bunker", "Beto", { private: true });
  connect("cripta", "Cleo", { private: true, pass: "s3cret" });
  expect([pub, hidden].map((s) => s.last("welcome")?.access)).toEqual([
    { private: false, locked: false },
    { private: true, locked: false },
  ]);
  expect(await listed()).toEqual(["plaza"]);
  rooms.shutdown(); // saved, closed
  expect(store.list().map((r) => r.room)).toEqual(["plaza"]);
  expect(await listed()).toEqual(["plaza"]);
  const saved = store.load("cripta");
  expect(saved?.access?.private).toBe(true);
  expect(JSON.stringify(saved)).not.toContain("s3cret"); // only salt + scrypt hash
  store.close();
});

test("a password lets in who knows it; a wrong or missing one is turned away before joining", () => {
  const { room, join } = createRoom("cripta", null, {});
  const owner = join("Ana", 10, { private: true, pass: "clave-larga" });
  expect(owner.last("welcome")?.access).toEqual({ private: true, locked: true });
  for (const pass of ["otra", undefined]) {
    const intruder = join("Beto", 10, { pass });
    expect(intruder.all("welcome")).toEqual([]);
    expect(intruder.last("error")?.message).toBe(REFUSED.pass.message);
    expect(intruder.closed).toBe(REFUSED.pass.code);
  }
  expect(owner.all("join")).toEqual([]); // nobody got in
  const friend = join("Cleo", 10, { pass: "clave-larga" });
  expect(friend.last("welcome")?.players.map((p) => p.name)).toEqual(["Ana"]);
  room.dispose();
});

test("a room's access is fixed when it is created: later players cannot change it", () => {
  const store = new RoomStore(":memory:");
  const first = createRoom("plaza", store, {});
  first.join("Ana"); // public, no password
  first.join("Beto", 10, { private: true, pass: "mia" }).last("welcome");
  first.room.save();
  first.room.dispose();
  expect(store.load("plaza")?.access).toEqual({ private: false });
  const again = createRoom("plaza", store, {});
  expect(again.join("Cleo", 10, { private: true, pass: "mia" }).last("welcome")?.access).toEqual({
    private: false,
    locked: false,
  });
  expect(again.join("Dani").last("welcome")).toBeDefined(); // still open, no password needed
  again.room.dispose();
  store.close();
});
