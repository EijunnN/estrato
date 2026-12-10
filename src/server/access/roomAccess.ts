import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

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

/** A public room with no password: every room saved before v20. */
export const OPEN: RoomAccess = { private: false };

const derive = (pass: string, salt: string) => scryptSync(pass, Buffer.from(salt, "hex"), 32);

/** A password as a client sends it: a string of 1..MAX_PASS characters, or nothing. */
export function cleanPass(raw: unknown): string | null {
  return typeof raw === "string" && raw.length > 0 && raw.length <= MAX_PASS ? raw : null;
}

/** The access a creator asks for (`private` flag and optional password). */
export function makeAccess(wantPrivate: unknown, rawPass: unknown): RoomAccess {
  const access: RoomAccess = { private: wantPrivate === true };
  const pass = cleanPass(rawPass);
  if (!pass) return access;
  const salt = randomBytes(16).toString("hex");
  return { ...access, salt, hash: derive(pass, salt).toString("hex") };
}

/** True if the room has no password, or `rawPass` is it (compared in constant time). */
export function passOk(access: RoomAccess, rawPass: unknown): boolean {
  if (!access.hash || !access.salt) return true;
  const pass = cleanPass(rawPass);
  if (!pass) return false;
  const want = Buffer.from(access.hash, "hex");
  const got = derive(pass, access.salt);
  return want.length === got.length && timingSafeEqual(want, got);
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
