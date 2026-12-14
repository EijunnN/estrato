import { expect, test } from "bun:test";
import { apiRoutes } from "../../../src/server/http/api";
import { RoomStore } from "../../../src/server/persist/RoomStore";
import { RoomManager } from "../../../src/server/RoomManager";
import type { SocketData } from "../../../src/server/types";
import type { ServerMsg } from "../../../src/shared/net/protocol";
import { testToken } from "../../support/roomHarness";

/** The game server as index.ts wires it, on a free port. */
function serve(store: RoomStore) {
  const rooms = new RoomManager(store);
  const server = Bun.serve({
    port: 0,
    routes: apiRoutes(rooms, store),
    fetch(req, srv) {
      const url = new URL(req.url);
      if (url.pathname !== "/ws") return new Response("Not found", { status: 404 });
      if (rooms.stopping) return new Response("Updating", { status: 503 });
      const lang = url.searchParams.get("lang") ?? undefined;
      const data: SocketData = { room: url.searchParams.get("room") ?? "", playerId: 0, lang };
      return srv.upgrade(req, { data }) ? undefined : new Response("no", { status: 400 });
    },
    websocket: {
      data: {} as SocketData,
      open: (ws) => rooms.open(ws),
      message: (ws, msg) => rooms.message(ws, typeof msg === "string" ? msg : new Uint8Array(msg)),
      close: (ws) => rooms.close(ws),
    },
  });
  rooms.attach(server);
  return { rooms, server };
}

/** A real client over a real WebSocket: everything it is told, in order, ending with how it was closed. */
function player(port: number, name: string, lang: string) {
  const seen: Array<ServerMsg | { closed: number }> = [];
  const ws = new WebSocket(`ws://localhost:${port}/ws?room=obra&lang=${lang}`);
  const joined = new Promise<void>((resolve) => {
    ws.onmessage = (e) => {
      if (typeof e.data !== "string") return;
      const msg = JSON.parse(e.data) as ServerMsg;
      seen.push(msg);
      if (msg.t === "welcome") resolve();
    };
  });
  const closed = new Promise<number>((resolve) => {
    ws.onclose = (e) => {
      seen.push({ closed: e.code });
      resolve(e.code);
    };
  });
  ws.onopen = () => ws.send(JSON.stringify({ t: "hello", name, hue: 20, token: testToken(name), lang }));
  return { seen, joined, closed };
}

test("over real sockets: the notice arrives before the restart close, the old server answers 503, the new one has another boot and the room", async () => {
  const store = new RoomStore(":memory:");
  const old = serve(store);
  const port = old.server.port ?? 0;
  const ana = player(port, "Ana", "es");
  const bo = player(port, "Bo", "en");
  await Promise.all([ana.joined, bo.joined]);
  const boot = (await (await fetch(`http://localhost:${port}/api/health`)).json()).boot;
  expect(boot).toBe(old.rooms.boot);

  old.rooms.restart();
  expect(await Promise.all([ana.closed, bo.closed])).toEqual([1012, 1012]);
  for (const [p, word] of [
    [ana, "Desplegando una nueva versión"],
    [bo, "Deploying a new version"],
  ] as const) {
    const tail = p.seen.slice(-2);
    expect(tail[0]).toMatchObject({ t: "deploy", stage: "now" });
    expect((tail[0] as { message: string }).message).toContain(word);
    expect(tail[1]).toEqual({ closed: 1012 });
    expect(p.seen.find((m) => "t" in m && m.t === "server")).toEqual({ t: "server", boot });
  }
  // The old process, in the moment before it exits: not available, and no way in.
  expect((await fetch(`http://localhost:${port}/api/health`)).status).toBe(503);
  expect((await fetch(`http://localhost:${port}/api/rooms`)).status).toBe(503);
  expect((await fetch(`http://localhost:${port}/ws?room=obra`)).status).toBe(503);
  await old.server.stop(true);

  // The new process: another boot, and the room as it was saved.
  const next = serve(store);
  const health = await (await fetch(`http://localhost:${next.server.port}/api/health`)).json();
  expect(health.ok).toBe(true);
  expect(health.boot).not.toBe(boot);
  const rows = (await (await fetch(`http://localhost:${next.server.port}/api/rooms`)).json()) as Array<{
    room: string;
  }>;
  expect(rows.map((r) => r.room)).toEqual(["obra"]);
  const back = player(next.server.port ?? 0, "Ana", "es");
  await back.joined;
  next.rooms.shutdown();
  await next.server.stop(true);
  store.close();
});
