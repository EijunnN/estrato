import { t } from "../../shared/i18n/t";

/** Close code when the same operator joins the room from another tab or device: not a drop, never reconnect. */
export const REPLACED = 4005;

/** First check after the connection drops, and the longest wait between checks (ms). */
const FIRST_CHECK = 1500;
const MAX_WAIT = 8000;

/** What the reconnect loop needs from the page (the browser's, or a test's stand-ins). */
export interface ReconnectDeps {
  /** Is the server answering? (GET /api/rooms, never from the cache.) */
  alive: () => Promise<boolean>;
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
