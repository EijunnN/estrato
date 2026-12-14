import type { RoomStore, SavedRoom } from "../persist/RoomStore";
import type { RoomManager } from "../RoomManager";
import { clientIp, reportHandler } from "./report";

/** One row of GET /api/rooms: every open room (with who is online) and every saved one. */
export interface RoomListing {
  room: string;
  players: number;
  online: boolean;
  /** What the save says (null: open but never saved yet). */
  saved: Omit<SavedRoom, "room"> | null;
}

/** Open rooms (most players first) and then the saved ones, most recent first; a room open and saved appears once. */
export function roomListing(open: Array<{ room: string; players: number }>, store: RoomStore | null): RoomListing[] {
  const saved = new Map((store?.list() ?? []).map(({ room, ...s }) => [room, s]));
  const live = [...open].sort((a, b) => b.players - a.players);
  const rows: RoomListing[] = live.map((r) => ({ ...r, online: r.players > 0, saved: saved.get(r.room) ?? null }));
  for (const [room, s] of saved)
    if (!live.some((r) => r.room === room)) rows.push({ room, players: 0, online: false, saved: s });
  return rows;
}

type Rooms = Pick<RoomManager, "stats"> & Partial<Pick<RoomManager, "boot" | "stopping">>;

/** The server's JSON routes (index.ts), separate so tests can serve them. */
export function apiRoutes(rooms: Rooms, store: RoomStore | null) {
  const report = reportHandler(store?.reports ?? null);
  // While a deploy stops this process it is "not available" to whoever checks (reconnecting clients, the container's
  // health check): nobody reloads into the server that is about to exit.
  const leaving = () => Response.json({ ok: false, stopping: true, boot: rooms.boot }, { status: 503 });
  return {
    "/api/rooms": () => (rooms.stopping ? leaving() : Response.json(roomListing(rooms.stats(), store))),
    /** Is the server up, and which run of it: a client waiting for an update reloads when `boot` changes. */
    "/api/health": () => (rooms.stopping ? leaving() : Response.json({ ok: true, boot: rooms.boot })),
    "/api/report": {
      POST: (req: Request, srv: { requestIP(r: Request): { address: string } | null }) =>
        report(req, clientIp(req, srv.requestIP(req)?.address)),
    },
  };
}
