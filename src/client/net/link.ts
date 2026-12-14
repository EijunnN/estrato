import { getLocale } from "../../shared/i18n/locale";
/** What a connection tells its client. */
export interface LinkEvents {
  open(): void;
  message(data: string | ArrayBuffer): void;
  /** The other side closed it (never fired after our own `close`). */
  close(code: number, reason: string): void;
  error(): void;
}

/** A connection to a room's host: the game server over a WebSocket, or a room running in this page (local/). */
export interface Link {
  readonly open: boolean;
  send(data: string | ArrayBuffer): void;
  /** Leave on purpose. */
  close(): void;
}

/** Opens a link to `room` (`sandbox`: ask for every recipe unlocked, for a new room). */
export type Dial = (room: string, sandbox: boolean, on: LinkEvents) => Link;

/** The game server's WebSocket: binary for movement, JSON text for events. */
export const dialServer: Dial = (room, sandbox, on) => {
  const proto = location.protocol === "https:" ? "wss" : "ws";
  const free = sandbox ? "&sandbox=1" : "";
  // The language goes in the address too: a full room turns the socket away before any hello.
  const ws = new WebSocket(
    `${proto}://${location.host}/ws?room=${encodeURIComponent(room)}${free}&lang=${getLocale()}`,
  );
  ws.binaryType = "arraybuffer";
  ws.onopen = () => on.open();
  ws.onerror = () => on.error();
  ws.onclose = (e) => on.close(e.code, e.reason);
  ws.onmessage = (e) => on.message(e.data);
  return {
    get open() {
      return ws.readyState === WebSocket.OPEN;
    },
    send: (data) => ws.send(data),
    close() {
      ws.onclose = null;
      ws.close(1000, "leave");
    },
  };
};
