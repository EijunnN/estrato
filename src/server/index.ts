import index from "../client/index.html";
import studio from "../studio/index.html";
import { apiRoutes } from "./http/api";
import { serveAsset } from "./http/assets";
import { staticSite } from "./http/site";
import { RoomStore } from "./persist/RoomStore";
import { RoomManager } from "./RoomManager";
import { manifest } from "./studio/manifest";
import type { SocketData } from "./types";

const isDev = process.env.NODE_ENV !== "production";
/** After the deploy notice and the restart close: time for them to reach every client before the process exits. */
const EXIT_AFTER_MS = 250;
/** What the early warning says is left (whoever deploys sends the signal about this long before). */
const WARN_SECS = Number(process.env.ESTRATO_DEPLOY_WARN_SECS ?? 30);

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

const site = process.env.ESTRATO_WEB ? staticSite(process.env.ESTRATO_WEB) : null;
const server = Bun.serve({
  port: Number(process.env.PORT ?? 3000),
  hostname: process.env.HOST ?? "0.0.0.0",
  development: isDev ? { hmr: true, console: true } : false,
  routes: {
    "/": site ? (req: Request) => site(req)! : index,
    "/studio": isDev ? studio : false,
    "/studio/catalog": isDev ? manifest : false,
    ...apiRoutes(rooms, store),
  },
  fetch(req, srv) {
    const url = new URL(req.url);
    if (url.pathname === "/ws") {
      if (rooms.stopping) return new Response("Updating", { status: 503 });
      const room = RoomManager.sanitizeRoom(url.searchParams.get("room"));
      const lang = url.searchParams.get("lang") ?? undefined;
      const data: SocketData = { room, playerId: 0, sandbox: url.searchParams.get("sandbox") === "1", lang };
      if (srv.upgrade(req, { data })) return;
      return new Response("WebSocket upgrade failed", { status: 400 });
    }
    return site?.(req) ?? serveAsset(req) ?? new Response("Not found", { status: 404 });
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
  // Ctrl+C or a deploy (`docker compose up -d` stops the container with SIGTERM): save every room, tell the players a
  // new version is going in and close their sockets as a restart; a moment later (so the notice gets out) exit.
  const stop = () => {
    const now = hot.__estrato;
    if (!now || now.rooms.stopping) return;
    now.rooms.restart();
    setTimeout(() => {
      now.store.close();
      process.exit(0);
    }, EXIT_AFTER_MS);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  // Optional early warning before a deploy: `docker compose kill -s USR2 estrato` (Windows has no such signal).
  try {
    process.on("SIGUSR2", () => hot.__estrato?.rooms.notify("soon", WARN_SECS));
  } catch {}
}
console.log(`Estrato server → ${server.url}  (ws: /ws?room=<name>[&sandbox=1])`);
