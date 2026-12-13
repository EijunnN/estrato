/** Longest room password a player may set. */
export const MAX_PASS = 40;

/**
 * Who may find and enter a room, fixed when the room is created (saved with it from v20). `private` hides it from
 * the public listing; `salt` + `hash` (scrypt, hex) lock it with a password, which is never stored in clear.
 */
export interface RoomAccess {
  private: boolean;
  salt?: string;
  hash?: string;
}

/**
 * The secrets side of a room's door, given to the room by whoever hosts it: the game server hashes operator tokens
 * and passwords (serverKeys.ts, node:crypto); a room played on one device has a single operator and no password
 * (LOCAL_KEYS), so the same Room runs in a browser.
 */
export interface RoomKeys {
  /** The operator key for a client's secret token (a throwaway "~…" key when it has none). */
  ownerKey(token: unknown): string;
  /** The access a creator asks for (`private` flag and optional password). */
  makeAccess(wantPrivate: unknown, rawPass: unknown): RoomAccess;
  /** True if the room has no password, or `rawPass` is it. */
  passOk(access: RoomAccess, rawPass: unknown): boolean;
}

/** A public room with no password: every room saved before v20. */
export const OPEN: RoomAccess = { private: false };

/** The operator key of whoever plays a room on their own device. */
export const LOCAL_KEY = "local";

/** A room on one device: one operator who owns everything in it, never a password. */
export const LOCAL_KEYS: RoomKeys = {
  ownerKey: () => LOCAL_KEY,
  makeAccess: () => ({ ...OPEN }),
  passOk: () => true,
};

/** A password as a client sends it: a string of 1..MAX_PASS characters, or nothing. */
export function cleanPass(raw: unknown): string | null {
  return typeof raw === "string" && raw.length > 0 && raw.length <= MAX_PASS ? raw : null;
}

const HEX = /^[0-9a-f]+$/;

/** Access as it comes from a save: anything broken loads as an open room (`null`: the save has none). */
export function accessOf(raw: unknown): RoomAccess | null {
  if (!raw || typeof raw !== "object") return null;
  const { private: hidden, salt, hash } = raw as Record<string, unknown>;
  const access: RoomAccess = { private: hidden === true };
  const locked = typeof salt === "string" && typeof hash === "string" && HEX.test(salt) && HEX.test(hash);
  return locked ? { ...access, salt, hash } : access;
}
