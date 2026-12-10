import { machineFor } from "../../shared/data/machines";
import type { GhostState } from "../../shared/net/buildMsgs";
import type { ServerMsg } from "../../shared/net/protocol";

/** A build preview goes out at most this often per player (ms); clearing one is never held back. */
const GHOST_EVERY = 50;
/** A ping (T, or a click on the map) at most this often per player (ms). */
const MARK_EVERY = 800;

const finite = (...v: unknown[]) => v.every((n) => typeof n === "number" && Number.isFinite(n));

/**
 * What teammates see of each other's intent: the machine someone is about to place (their build preview) and the
 * spots they ping, passed on to the room with a rate limit. A cleared preview (no item) always goes out at once:
 * dropping it under the limit would leave the hologram frozen (red) on everyone else's screen.
 */
export class TeamSignals {
  private readonly lastGhost = new Map<number, number>();
  private readonly lastMark = new Map<number, number>();

  constructor(private readonly broadcast: (msg: ServerMsg) => void) {}

  /** Player `id`'s build preview, from the network. */
  ghost(id: number, msg: GhostState, now: number) {
    const item = machineFor(msg.item) ? msg.item : null;
    if (item === null) return this.clearGhost(id);
    if (now - (this.lastGhost.get(id) ?? -Infinity) <= GHOST_EVERY || !finite(msg.x, msg.z, msg.rot)) return;
    this.lastGhost.set(id, now);
    const y = finite(msg.y) ? msg.y : undefined;
    this.broadcast({ t: "ghost", player: id, item, x: msg.x, z: msg.z, rot: msg.rot, ok: !!msg.ok, y });
  }

  /** Player `id` stopped previewing (or placed their last one): their hologram goes for everyone, now. */
  clearGhost(id: number) {
    this.lastGhost.delete(id);
    this.broadcast({ t: "ghost", player: id, item: null, x: 0, z: 0, rot: 0, ok: false });
  }

  /** Player `id` pings a spot. */
  mark(id: number, msg: { x: unknown; y: unknown; z: unknown }, now: number) {
    const { x, y, z } = msg;
    if (!finite(x, y, z) || now - (this.lastMark.get(id) ?? -Infinity) <= MARK_EVERY) return;
    this.lastMark.set(id, now);
    this.broadcast({ t: "mark", player: id, x: x as number, y: y as number, z: z as number });
  }
}
