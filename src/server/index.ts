import index from "../client/index.html";
import { RoomManager } from "./RoomManager";
import type { SocketData } from "./types";

const isDev = process.env.NODE_ENV !== "production";
const rooms = new RoomManager();

const server = Bun.serve({
  port: Number(process.env.PORT ?? 3000),
  hostname: process.env.HOST ?? "0.0.0.0",
  development: isDev ? { hmr: true, console: true } : false,
  routes: {
    "/": index,
    "/api/rooms": () => Response.json(rooms.stats()),
  },
  fetch(req, srv) {
    const url = new URL(req.url);
    if (url.pathname === "/ws") {
      const data: SocketData = { room: RoomManager.sanitizeRoom(url.searchParams.get("room")), playerId: 0 };
      if (srv.upgrade(req, { data })) return;
      return new Response("WebSocket upgrade failed", { status: 400 });
    }
    return new Response("Not found", { status: 404 });
  },
  websocket: {
    data: {} as SocketData,
    maxPayloadLength: 16 * 1024,
    idleTimeout: 60,
    open: (ws) => rooms.open(ws),
    message: (ws, msg) => rooms.message(ws, typeof msg === "string" ? msg : new Uint8Array(msg)),
    close: (ws) => rooms.close(ws),
  },
});

rooms.attach(server);
console.log(`Estrato server → ${server.url}  (ws: /ws?room=<nombre>)`);
