/** Where the browser keeps things: localStorage, or a stand-in in tests. */
export type KeyStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const KEY = "estrato.operator.v1";
/** Shortest token accepted (the game makes 64 hex digits; the server takes 16 to 256 printable characters). */
export const MIN_TOKEN = 16;
const TOKEN = /^[\x21-\x7e]{16,256}$/;

/** A fresh secret: 32 random bytes as 64 hex digits. */
export function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** A token as pasted by the player: trimmed, or null if too short, too long or with spaces or odd characters. */
export function validToken(raw: string): string | null {
  const t = raw.trim();
  return t.length >= MIN_TOKEN && TOKEN.test(t) ? t : null;
}

const browserStore = (): KeyStore | null => {
  try {
    return localStorage;
  } catch {
    return null; // storage blocked: a token for this page only
  }
};

let pageToken: string | null = null;

/**
 * This browser's operator token, made once and kept: it is who the player is in every room (their things are kept
 * under its hash), sent only in the hello and never shown to other players.
 */
export function getOperatorToken(store: KeyStore | null = browserStore()): string {
  try {
    const saved = validToken(store?.getItem(KEY) ?? "");
    if (saved) return saved;
    if (store && !pageToken) {
      const made = newToken();
      store.setItem(KEY, made);
      return made;
    }
  } catch {
    /* storage blocked: fall through to a token for this page only */
  }
  pageToken ??= newToken();
  return pageToken;
}

/** Take the identity from another browser or PC: false if `raw` is not a valid token (nothing changes). */
export function setOperatorToken(raw: string, store: KeyStore | null = browserStore()): boolean {
  const t = validToken(raw);
  if (!t) return false;
  try {
    if (!store) throw new Error("no storage");
    store.setItem(KEY, t);
  } catch {
    pageToken = t;
  }
  return true;
}
