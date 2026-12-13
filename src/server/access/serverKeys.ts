import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cleanPass, type RoomAccess, type RoomKeys } from "./roomAccess";

/** A token a client may present: 16 to 256 printable ASCII characters (the game makes 64 hex digits). */
const TOKEN = /^[\x21-\x7e]{16,256}$/;

export const sha256Hex = (s: string) => createHash("sha256").update(s).digest("hex");

const derive = (pass: string, salt: string) => scryptSync(pass, Buffer.from(salt, "hex"), 32);

/**
 * The game server's keys (node:crypto, so never bundled for the browser). The operator key for a client's secret
 * token is its sha256, so the token itself is never stored or sent on; a client with no (valid) token gets a throwaway
 * key for this connection only: it starts empty and nothing is kept for it. Throwaway keys start with "~", which
 * neither a hash nor a player name can (see sanitizeName). Passwords are kept as scrypt hashes and compared in
 * constant time.
 */
export const SERVER_KEYS: RoomKeys = {
  ownerKey: (token) =>
    typeof token === "string" && TOKEN.test(token) ? sha256Hex(token) : `~${randomBytes(12).toString("hex")}`,
  makeAccess(wantPrivate, rawPass) {
    const access: RoomAccess = { private: wantPrivate === true };
    const pass = cleanPass(rawPass);
    if (!pass) return access;
    const salt = randomBytes(16).toString("hex");
    return { ...access, salt, hash: derive(pass, salt).toString("hex") };
  },
  passOk(access, rawPass) {
    if (!access.hash || !access.salt) return true;
    const pass = cleanPass(rawPass);
    if (!pass) return false;
    const want = Buffer.from(access.hash, "hex");
    const got = derive(pass, access.salt);
    return want.length === got.length && timingSafeEqual(want, got);
  },
};
