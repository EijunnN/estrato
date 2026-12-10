import { NET } from "../../shared/data/constants";
import {
  BinOp,
  type ClientMsg,
  decodeSnapshot,
  encodeClientState,
  type PlayerNetState,
  type ServerMsg,
  type SnapshotEntry,
} from "../../shared/net/protocol";
import { Emitter } from "../core/Events";

type NetEvents = {
  [K in ServerMsg["t"]]: Extract<ServerMsg, { t: K }>;
} & {
  snapshot: { time: number; entries: SnapshotEntry[] };
  /** `code`: the WebSocket close code (4005: the same operator joined from somewhere else). */
  disconnected: { reason: string; code: number };
};

/**
 * WebSocket transport. Binary for movement, JSON for events.
 * Also maintains a server-clock estimate for snapshot interpolation and RTT.
 */
export class NetClient extends Emitter<NetEvents> {
  private ws: WebSocket | null = null;
  private stateBuf = new ArrayBuffer(22);
  private sendAcc = 0;
  private clockOffset: number | null = null; // local - server (ms)
  private pingId = 0;
  private pingSentAt = new Map<number, number>();
  private pingTimer = 0;
  /** Back on the tab: ping at once (background tabs throttle the timer), so the clock and RTT catch up. */
  private readonly onVisible = () => {
    if (document.visibilityState === "visible") this.ping();
  };
  rtt = 0;
  selfId = 0;

  /**
   * `sandbox`: ask for a room with every recipe unlocked; `access.private`/`access.pass`: hide it from the public list
   * and lock it (both only for a new room: a saved one keeps its own); `access.pass` also opens a locked room.
   * `access.token` is the operator's secret identity (app/identity.ts). A refusal rejects with the server's reason.
   */
  connect(
    room: string,
    name: string,
    hue: number,
    sandbox = false,
    access: { token: string; pass?: string; private?: boolean } = { token: "" },
  ): Promise<Extract<ServerMsg, { t: "welcome" }>> {
    const proto = location.protocol === "https:" ? "wss" : "ws";
    const free = sandbox ? "&sandbox=1" : "";
    const ws = new WebSocket(`${proto}://${location.host}/ws?room=${encodeURIComponent(room)}${free}`);
    ws.binaryType = "arraybuffer";
    this.ws = ws;
    let refused: string | null = null;
    const offError = this.on("error", (m) => {
      refused = m.message;
    });
    return new Promise((resolve, reject) => {
      const off = this.on("welcome", (w) => {
        offError();
        off();
        this.selfId = w.id;
        this.clockOffset = performance.now() - w.time;
        resolve(w);
      });
      ws.onopen = () => this.send({ t: "hello", name, hue, ...access });
      ws.onerror = () => reject(new Error("No se pudo conectar al servidor."));
      ws.onclose = (e) => {
        clearInterval(this.pingTimer);
        document.removeEventListener("visibilitychange", this.onVisible);
        reject(new Error(refused ?? (e.reason || "Conexión cerrada.")));
        this.emit("disconnected", { reason: e.reason || "Conexión perdida", code: e.code });
      };
      ws.onmessage = (e) => this.onMessage(e.data);
      this.pingTimer = window.setInterval(() => this.ping(), 2000);
      document.addEventListener("visibilitychange", this.onVisible);
    });
  }

  /** Leave the room on purpose: no "connection lost" afterwards. */
  close() {
    clearInterval(this.pingTimer);
    document.removeEventListener("visibilitychange", this.onVisible);
    const ws = this.ws;
    this.ws = null;
    if (!ws) return;
    ws.onclose = null;
    ws.close(1000, "leave");
  }

  send(msg: ClientMsg) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  /** Rate-limited state upload; call every frame. */
  sendState(dt: number, s: PlayerNetState) {
    this.sendAcc += dt;
    if (this.sendAcc < 1 / NET.CLIENT_SEND_HZ) return;
    this.sendAcc = 0;
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(encodeClientState(s, this.stateBuf));
  }

  /** Server-clock time at which remote entities should be rendered. */
  renderTime(): number {
    if (this.clockOffset === null) return 0;
    return performance.now() - this.clockOffset - NET.INTERP_DELAY_MS;
  }

  private ping() {
    const id = ++this.pingId;
    this.pingSentAt.set(id, performance.now());
    this.send({ t: "ping", id });
  }

  private onMessage(data: string | ArrayBuffer) {
    if (typeof data !== "string") {
      if (new DataView(data).getUint8(0) === BinOp.Snapshot) {
        const snap = decodeSnapshot(data);
        if (!snap) return;
        // Clock sync: keep the smallest observed offset (least-delayed packet), drift slowly.
        const sample = performance.now() - snap.time;
        if (this.clockOffset === null || sample < this.clockOffset) this.clockOffset = sample;
        else this.clockOffset += (sample - this.clockOffset) * 0.002;
        this.emit("snapshot", snap);
      }
      return;
    }
    let msg: ServerMsg;
    try {
      msg = JSON.parse(data);
    } catch {
      return;
    }
    if (msg.t === "pong") {
      const sent = this.pingSentAt.get(msg.id);
      if (sent !== undefined) {
        this.pingSentAt.delete(msg.id);
        const r = performance.now() - sent;
        this.rtt = this.rtt ? this.rtt * 0.8 + r * 0.2 : r;
      }
    }
    this.emit(msg.t, msg as never);
  }
}
