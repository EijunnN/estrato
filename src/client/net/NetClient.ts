import { NET } from "../../shared/data/constants";
import { getLocale, onLocale } from "../../shared/i18n/locale";
import { t } from "../../shared/i18n/t";
import {
  BinOp,
  CLIENT_STATE_SIZE,
  type ClientMsg,
  decodeSnapshot,
  encodeClientState,
  type PlayerNetState,
  type ServerMsg,
  type SnapshotEntry,
} from "../../shared/net/protocol";
import { Emitter } from "../core/Events";
import { type Dial, dialServer, type Link } from "./link";

type NetEvents = {
  [K in ServerMsg["t"]]: Extract<ServerMsg, { t: K }>;
} & {
  snapshot: { time: number; entries: SnapshotEntry[] };
  /** `code`: the WebSocket close code (4005: the same operator joined from somewhere else). */
  disconnected: { reason: string; code: number };
};

/**
 * The client's end of a room: binary for movement, JSON for events, over a link to its host (the game server's
 * WebSocket unless told otherwise: a local room dials the one running in this page).
 * Also maintains a server-clock estimate for snapshot interpolation and RTT.
 */
export class NetClient extends Emitter<NetEvents> {
  private ws: Link | null = null;
  private stateBuf = new ArrayBuffer(CLIENT_STATE_SIZE);
  private sendAcc = 0;
  private clockOffset: number | null = null; // local - server (ms)
  private pingId = 0;
  private pingSentAt = new Map<number, number>();
  private pingTimer: ReturnType<typeof setInterval> | undefined;
  /** Back on the tab: ping at once (background tabs throttle the timer), so the clock and RTT catch up. */
  private readonly onVisible = () => {
    if (document.visibilityState === "visible") this.ping();
  };
  private stopLang: () => void = () => {};
  rtt = 0;
  selfId = 0;
  afterWelcome?: (message: ServerMsg, send: () => void) => void;
  closed = false;
  /** Which run of the server this is connected to (none on a room hosted in this page). */
  boot?: string;

  constructor(private readonly dial: Dial = dialServer) {
    super();
  }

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
    let refused: string | null = null;
    const offError = this.on("error", (m) => {
      refused = m.message;
    });
    return new Promise((resolve, reject) => {
      this.on("server", (m) => {
        this.boot = m.boot;
      });
      const off = this.on("welcome", (w) => {
        offError();
        off();
        this.selfId = w.id;
        this.clockOffset = performance.now() - w.time;
        resolve(w);
      });
      this.ws = this.dial(room, sandbox, {
        open: () => this.send({ t: "hello", name, hue, ...access, lang: getLocale() }),
        error: () => reject(new Error(t("room.connectFailed"))),
        close: (code, reason) => {
          this.closed = true;
          this.stopPings();
          this.stopLang();
          reject(new Error(refused ?? (reason || t("room.closed"))));
          this.emit("disconnected", { reason: reason || t("room.lost"), code });
        },
        message: (data) => this.onMessage(data),
      });
      this.pingTimer = setInterval(() => this.ping(), 2000);
      this.stopLang();
      // A change of language reaches the room at once: its next answers and announcements come in it.
      this.stopLang = onLocale((lang) => this.send({ t: "lang", lang }));
      globalThis.document?.addEventListener("visibilitychange", this.onVisible);
    });
  }

  /** Leave the room on purpose: no "connection lost" afterwards. */
  close() {
    this.stopLang();
    this.stopPings();
    this.ws?.close();
    this.ws = null;
  }

  private stopPings() {
    clearInterval(this.pingTimer);
    globalThis.document?.removeEventListener("visibilitychange", this.onVisible);
  }

  send(msg: ClientMsg) {
    if (this.ws?.open) this.ws.send(JSON.stringify(msg));
  }

  /** Rate-limited state upload; call every frame. */
  sendState(dt: number, s: PlayerNetState) {
    this.sendAcc += dt;
    if (this.sendAcc < 1 / NET.CLIENT_SEND_HZ) return;
    this.sendAcc = 0;
    if (this.ws?.open) this.ws.send(encodeClientState(s, this.stateBuf));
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
    const send = () => this.emit(msg.t, msg as never);
    if (this.afterWelcome && this.selfId && msg.t !== "welcome" && msg.t !== "pong") this.afterWelcome(msg, send);
    else send();
  }
}
