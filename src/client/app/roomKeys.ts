import { sanitizeRoom } from "../../shared/util/math";
import type { KeyStore } from "./identity";

/** A private or password-locked room this browser has been in: the public list never shows it. */
export interface RoomKey {
  room: string;
  /** Its password, if it has one (kept only on this device, to rejoin and reconnect without asking). */
  pass?: string;
  sandbox: boolean;
  /** Last visit (ms since epoch): newest first. */
  at: number;
}

const KEY = "estrato.rooms.v1";
const PENDING = "estrato.pending.v1";
const MAX = 12;
/** Longest password (the server's MAX_PASS). */
export const MAX_PASS = 40;

const local = (): KeyStore | null => {
  try {
    return localStorage;
  } catch {
    return null;
  }
};

function read<T>(store: KeyStore | null, key: string): T | null {
  try {
    const raw = store?.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(store: KeyStore | null, key: string, value: unknown) {
  try {
    store?.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: nothing remembered */
  }
}

const isKey = (k: unknown): k is RoomKey =>
  !!k && typeof k === "object" && typeof (k as RoomKey).room === "string" && typeof (k as RoomKey).at === "number";

/** The private rooms this browser remembers, newest first. */
export function roomKeys(store = local()): RoomKey[] {
  const list = read<unknown[]>(store, KEY);
  return Array.isArray(list) ? list.filter(isKey).sort((a, b) => b.at - a.at) : [];
}

export const roomKey = (room: string, store = local()) => roomKeys(store).find((k) => k.room === room);

/** Remember a room (or refresh it); a new password replaces the old one, a missing one keeps it. */
export function rememberRoom(entry: Omit<RoomKey, "at"> & { at?: number }, store = local()) {
  const old = roomKey(entry.room, store);
  const pass = entry.pass || old?.pass;
  const next: RoomKey = {
    room: entry.room,
    sandbox: entry.sandbox,
    at: entry.at ?? Date.now(),
    ...(pass ? { pass } : {}),
  };
  write(store, KEY, [next, ...roomKeys(store).filter((k) => k.room !== entry.room)].slice(0, MAX));
}

/** The invite link: `#key=` carries the password, which browsers never send to the server (nor proxies log). */
export function inviteUrl(origin: string, room: string, pass?: string): string {
  const base = `${origin}/?room=${encodeURIComponent(room)}`;
  return pass ? `${base}#key=${encodeURIComponent(pass)}` : base;
}

/**
 * An invite link's password (`#key=…`): remembered for the link's room and wiped from the address bar (`replace`
 * gets the URL without it). Returns the password, or null if the link has none.
 */
export function takeInviteKey(
  loc: { search: string; hash: string; pathname: string },
  replace: (url: string) => void,
  store = local(),
) {
  const pass = new URLSearchParams(loc.hash.replace(/^#/, "")).get("key")?.slice(0, MAX_PASS);
  if (!pass) return null;
  replace(loc.pathname + loc.search);
  const room = sanitizeRoom(new URLSearchParams(loc.search).get("room"));
  rememberRoom({ room, pass, sandbox: roomKey(room, store)?.sandbox ?? false }, store);
  return pass;
}

/** What the player asked for a room before the page reloads into it (the password never goes in the URL). */
export interface PendingJoin {
  room: string;
  pass?: string;
  private: boolean;
}

export const stashJoin = (join: PendingJoin, store: KeyStore | null = session()) => write(store, PENDING, join);

/** The request stashed for `room` before the reload, once (it is cleared). */
export function takeJoin(room: string, store: KeyStore | null = session()): PendingJoin | null {
  const join = read<PendingJoin>(store, PENDING);
  try {
    store?.removeItem(PENDING);
  } catch {
    /* ignore */
  }
  return join?.room === room ? join : null;
}

function session(): KeyStore | null {
  try {
    return sessionStorage;
  } catch {
    return null;
  }
}
