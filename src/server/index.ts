import index from "../client/index.html";
import { apiRoutes } from "./http/api";
import { serveAsset } from "./http/assets";
import { RoomStore } from "./persist/RoomStore";
import { RoomManager } from "./RoomManager";
import type { SocketData } from "./types";

const isDev = process.env.NODE_ENV !== "production";

// `bun --hot` re-runs this module in the same process: save and stop the rooms of
// the previous run first, so they don't keep ticking and overwrite newer saves.
const hot = globalThis as { __estrato?: { rooms: RoomManager; store: RoomStore } };
if (hot.__estrato) {
  hot.__estrato.rooms.shutdown();
  hot.__estrato.store.close();
}
const store = new RoomStore();
const rooms = new RoomManager(store);
const firstRun = !hot.__estrato;
hot.__estrato = { rooms, store };

const server = Bun.serve({
  port: Number(process.env.PORT ?? 3000),
  hostname: process.env.HOST ?? "0.0.0.0",
  development: isDev ? { hmr: true, console: true } : false,
  routes: {
    "/": index,
    ...apiRoutes(rooms, store),
  },
  fetch(req, srv) {
    const url = new URL(req.url);
    if (url.pathname === "/ws") {
      const room = RoomManager.sanitizeRoom(url.searchParams.get("room"));
      const lang = url.searchParams.get("lang") ?? undefined;
      const data: SocketData = { room, playerId: 0, sandbox: url.searchParams.get("sandbox") === "1", lang };
      if (srv.upgrade(req, { data })) return;
      return new Response("WebSocket upgrade failed", { status: 400 });
    }
    return serveAsset(req) ?? new Response("Not found", { status: 404 });
  },
  websocket: {
    data: {} as SocketData,
    maxPayloadLength: 32 * 1024,
    // Pings keep idle sockets alive through proxies (Caddy, Nginx) and background tabs, and drop dead ones.
    idleTimeout: 120,
    sendPings: true,
    open: (ws) => rooms.open(ws),
    message: (ws, msg) => rooms.message(ws, typeof msg === "string" ? msg : new Uint8Array(msg)),
    close: (ws) => rooms.close(ws),
  },
});

rooms.attach(server);

if (firstRun) {
  // Save everything before the process exits (Ctrl+C, container stop).
  const stop = () => {
    hot.__estrato?.rooms.shutdown();
    hot.__estrato?.store.close();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}
console.log(`Estrato server → ${server.url}  (ws: /ws?room=<name>[&sandbox=1])`);
