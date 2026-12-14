import { expect, test } from "bun:test";
import { apiRoutes } from "../../../src/server/http/api";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { RESTART, RoomManager } from "../../../src/server/RoomManager";
import { spanishIn } from "../../shared/i18n/spanish";
import { FakeBus, FakeSocket, testToken } from "../../support/roomHarness";

/** A server with two rooms: Ana (Spanish) and Bo (English) in one, Cy (joined in Spanish, switched to English) in another. */
function server() {
  const store = new RoomStore(":memory:");
  const rooms = new RoomManager(store);
  const bus = new FakeBus();
  rooms.attach(bus);
  const join = (room: string, name: string, lang?: string) => {
    const s = new FakeSocket(bus);
    s.data = { room, playerId: 0, ...(lang ? { lang } : {}) };
    rooms.open(s);
    rooms.message(s, JSON.stringify({ t: "hello", name, hue: 10, token: testToken(name), ...(lang ? { lang } : {}) }));
    expect([name, !!s.last("welcome")]).toEqual([name, true]);
    return s;
  };
  const ana = join("colonia", "Ana", "es");
  const bo = join("colonia", "Bo", "en");
  const cy = join("otra", "Cy");
  rooms.message(cy, JSON.stringify({ t: "lang", lang: "en" }));
  return { store, rooms, ana, bo, cy, api: apiRoutes(rooms, store) };
}

test("every socket learns which run of the server it joined, and /api/health tells the same", async () => {
  const { rooms, ana, bo, api } = server();
  expect(rooms.boot.length).toBeGreaterThan(6);
  expect(ana.last("server")?.boot).toBe(rooms.boot);
  expect(bo.last("server")?.boot).toBe(rooms.boot);
  const health = api["/api/health"]();
  expect(health.status).toBe(200);
  expect(await health.json()).toEqual({ ok: true, boot: rooms.boot });
  expect(new RoomManager().boot).not.toBe(rooms.boot); // the next run is another one
  rooms.shutdown();
});

test("the early warning reaches each player in their language and changes nothing else", () => {
  const { rooms, ana, bo, cy, api } = server();
  rooms.notify("soon", 30);
  const [es, en, late] = [ana, bo, cy].map((s) => s.last("deploy"));
  expect([es?.stage, es?.secs, en?.stage, en?.secs]).toEqual(["soon", 30, "soon", 30]);
  expect(es?.message).toContain("Nueva versión de Estrato en unos 30 s");
  expect(en?.message).toContain("New version of Estrato in about 30 s");
  expect(late?.message).toBe(en?.message); // changed language while playing: warned in the new one
  expect(spanishIn(en?.message ?? "")).toBeNull();
  expect([ana.closed, bo.closed, rooms.stopping, api["/api/rooms"]().status]).toEqual([null, null, false, 200]);
  rooms.shutdown();
});

test("a deploy saves every room, tells each player in their language, closes as a restart and answers 503", async () => {
  const { store, rooms, ana, bo, cy, api } = server();
  expect(store.list().map((r) => r.room)).toEqual([]);
  rooms.restart();

  // Nothing is lost: both rooms are on disk with who was in them.
  expect(
    store
      .list()
      .map((r) => r.room)
      .sort(),
  ).toEqual(["colonia", "otra"]);
  expect(Object.keys(store.load("colonia")?.players ?? {}).length).toBe(2);

  const [es, en, late] = [ana, bo, cy].map((s) => s.last("deploy"));
  expect([es?.stage, en?.stage, late?.stage]).toEqual(["now", "now", "now"]);
  expect(es?.message).toBe(
    "Desplegando una nueva versión de Estrato. Tu progreso está guardado; volverás a entrar en unos segundos.",
  );
  expect(en?.message).toBe(
    "Deploying a new version of Estrato. Your progress is saved; you will be back in a few seconds.",
  );
  expect(late?.message).toBe(en?.message);
  // The notice goes out before the close, and the close is "Service Restart".
  expect(RESTART).toBe(1012);
  expect([ana.closed, bo.closed, cy.closed]).toEqual([1012, 1012, 1012]);

  // While it stops it is not available: neither to a reconnecting client nor to the container's health check.
  expect(rooms.stopping).toBe(true);
  for (const path of ["/api/rooms", "/api/health"] as const) {
    const res = api[path]();
    expect([path, res.status]).toEqual([path, 503]);
    expect(await res.json()).toEqual({ ok: false, stopping: true, boot: rooms.boot });
  }
  expect(rooms.stats()).toEqual([]);
  // The sockets closing afterwards (as Bun reports them) find nothing left to do.
  for (const s of [ana, bo, cy]) rooms.close(s);
  store.close();
});
