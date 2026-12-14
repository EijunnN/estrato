import { t } from "../i18n/t";
/** Team chat (Enter): the lines on the wire and the rules the server applies to what players type. */

export const CHAT = {
  /** Longest message (characters, after cleaning). */
  MAX_LEN: 200,
  /** Lines the room remembers and sends to whoever joins. */
  HISTORY: 40,
  /** At most BURST messages per WINDOW_MS for each player. */
  BURST: 5,
  WINDOW_MS: 5000,
};

/**
 * One line of chat. `player`: someone wrote it (`from` in their suit's `hue`). `system`: the room reports something
 * (someone joined or left, a technology unlocked, a phase launched) or answers one player (`tone` "note").
 */
export interface ChatLine {
  id: number;
  kind: "player" | "system";
  text: string;
  from?: string;
  hue?: number;
  /** System lines: "event" (cyan, the whole room) or "note" (amber, only the player who asked). */
  tone?: "event" | "note";
}

export type ChatClientMsg = { t: "chat"; text: string };
export type ChatServerMsg = { t: "chat"; line: ChatLine };

/** A command and its description, which reads in the language active when it is read. */
function command(name: string, key: "status.chatPos" | "status.chatHelp"): [string, string] {
  const entry: [string, string] = [name, ""];
  Object.defineProperty(entry, 1, { get: () => t(key), enumerable: true });
  return entry;
}

/** The commands players can type (/help lists them, on the client). */
export const CHAT_COMMANDS: Array<[string, string]> = [
  command("/pos", "status.chatPos"),
  command("/help", "status.chatHelp"),
];

/** Control characters (C0, DEL, C1) and the line and paragraph separators. */
// biome-ignore lint/suspicious/noControlCharactersInRegex: stripping control characters is the point
const CONTROL = /[\x00-\x1f\x7f-\x9f\u{2028}\u{2029}]/gu;

/**
 * What a player typed, made safe to store and show: control characters and line breaks become spaces, runs of
 * spaces collapse, the ends are trimmed and it is cut to MAX_LEN. Empty when nothing is left (or not a string).
 */
export function cleanChat(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const flat = raw.replace(CONTROL, " ").replace(/\s+/g, " ");
  return [...flat.trim()].slice(0, CHAT.MAX_LEN).join("").trim();
}
