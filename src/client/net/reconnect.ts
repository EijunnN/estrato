import { t } from "../../shared/i18n/t";

/** Close code when the same operator joins the room from another tab or device: not a drop, never reconnect. */
export const REPLACED = 4005;

/** Close code "Service Restart": a deploy is replacing the server (never a network drop). */
export const RESTART = 1012;

/** What a closed connection means: the same operator came in elsewhere (stay out), a deploy (wait for the new
 * server), or anything else (a drop: come back as soon as the server answers). */
export const dropKind = (code: number, updating: boolean) =>
  code === REPLACED ? "replaced" : updating || code === RESTART ? "update" : "lost";

/** First check after the connection drops, and the longest wait between checks (ms). */
const FIRST_CHECK = 1500;
const MAX_WAIT = 8000;

/** What the reconnect loop needs from the page (the browser's, or a test's stand-ins). */
export interface ReconnectDeps {
  /** Is the server answering? (GET /api/rooms, never from the cache.) */
  alive: () => Promise<boolean>;
  /** Is the server up, and which run of it? (GET /api/health, never from the cache.) */
  health: () => Promise<{ ok: boolean; boot?: string }>;
  /** Load a URL (the page reloads into the game). */
  go: (url: string) => void;
  /** The notice: its text and the button that reconnects right away. */
  show: (text: string, now: () => void) => void;
  wait: (ms: number, then: () => void) => unknown;
}

const browser: Omit<ReconnectDeps, "show"> = {
  alive: () =>
    fetch("/api/rooms", { cache: "no-store" }).then(
      (r) => r.ok,
      () => false,
    ),
  health: () =>
    fetch("/api/health", { cache: "no-store" }).then(
      async (r) => ({ ok: r.ok, boot: (await r.json().catch(() => ({}))).boot as string | undefined }),
      () => ({ ok: false }),
    ),
  go: (url) => location.assign(url),
  wait: (ms, then) => setTimeout(then, ms),
};

/** The page that joins `room` again as soon as it loads (the menu's autoplay; a private room's password is kept
 * on this device by app/roomKeys.ts, so it is never in the URL). */
export const rejoinUrl = (room: string) => `/?room=${encodeURIComponent(room)}&autoplay`;

/**
 * After the connection drops without the player leaving: tell them, check the server every few seconds (backing off
 * up to MAX_WAIT) and, once it answers, reload into the same room, where the server puts them back where they stood
 * (saves v19). The notice's button reloads at once. Returns a stop function (nothing more happens after it).
 */
export function autoReconnect(
  room: string,
  reason: string,
  deps: Partial<ReconnectDeps> & Pick<ReconnectDeps, "show">,
) {
  const d = { ...browser, ...deps };
  let stopped = false;
  const go = () => {
    if (stopped) return;
    stopped = true;
    d.go(rejoinUrl(room));
  };
  const check = (delay: number, tries: number) =>
    d.wait(delay, async () => {
      if (stopped) return;
      if (await d.alive()) return go();
      const next = Math.min(MAX_WAIT, delay * 1.6);
      d.show(t("lobbyMore.reconnectTries", { reason, tries, secs: Math.round(next / 1000) }), go);
      check(next, tries + 1);
    });
  d.show(t("lobbyMore.reconnecting", { reason }), go);
  check(FIRST_CHECK, 1);
  return () => {
    stopped = true;
  };
}

/** While an update goes in: the first look, the longest wait between looks (ms) and the looks after which a server
 * that answers is taken as the new one even if it could not be told apart. */
const UPDATE_FIRST = 1000;
const UPDATE_MAX = 4000;
const PATIENCE = 12;

/**
 * The server said a new version is going in (its notice, or the restart close): say so calmly and look every little
 * while until the NEW server answers (a `boot` other than the one this page joined, or, not knowing it, an answer
 * after having seen it down), then reload into the same room, which also fetches the new game. The old process still
 * answering (503 while it stops) never counts. Returns a stop function.
 */
export function awaitUpdate(
  room: string,
  boot: string | undefined,
  deps: Partial<ReconnectDeps> & Pick<ReconnectDeps, "show">,
) {
  const d = { ...browser, ...deps };
  let stopped = false;
  let down = false;
  const go = () => {
    if (stopped) return;
    stopped = true;
    d.go(rejoinUrl(room));
  };
  const check = (delay: number, tries: number) =>
    d.wait(delay, async () => {
      if (stopped) return;
      const h = await d.health();
      if (!h.ok) down = true;
      else if ((boot && h.boot ? h.boot !== boot : down) || tries >= PATIENCE) return go();
      const next = Math.min(UPDATE_MAX, delay * 1.4);
      d.show(t("lobbyMore.updatingTries", { secs: Math.round(next / 1000) }), go);
      check(next, tries + 1);
    });
  d.show(t("lobbyMore.updating"), go);
  check(UPDATE_FIRST, 1);
  return () => {
    stopped = true;
  };
}
