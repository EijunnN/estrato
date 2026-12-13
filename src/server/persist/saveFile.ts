import { sanitizeRoom } from "../../shared/util/math";
import { LOCAL_KEY } from "../access/roomAccess";
import { LOADABLE_VERSIONS, type RoomSave } from "./roomSave";

/** What marks an exported room file, and the largest one read. */
export const SAVE_FILE = "estrato-sala";
export const MAX_SAVE_BYTES = 64 * 1024 * 1024;

/** A room exported to a .json file: the world comes from the room's name (its seed), the rest is the save. */
export interface SaveFile {
  format: typeof SAVE_FILE;
  room: string;
  exportedAt: number;
  save: RoomSave;
}

/** What the menus show of a save without opening it. */
export interface SaveSummary {
  /** Campaign phase (1–4), null in free mode or before the campaign (v1–v14). */
  phase: number | null;
  completed: boolean;
  sandbox: boolean;
  machines: number;
}

export function summarize(s: RoomSave): SaveSummary {
  const sandbox = s.tech?.sandbox === true;
  const phase = Number.isInteger(s.campaign?.phase) ? (s.campaign?.phase ?? null) : null;
  return {
    sandbox,
    phase: sandbox ? null : phase,
    completed: s.campaign?.completed === true,
    machines: s.machines.length,
  };
}

export const exportSave = (room: string, save: RoomSave, now = Date.now()): string =>
  JSON.stringify({ format: SAVE_FILE, room, exportedAt: now, save } satisfies SaveFile);

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPair = (v: unknown) => Array.isArray(v) && v.length === 2 && v.every(isNum);
const isPlaced = (v: unknown) => isObject(v) && isNum(v.id) && typeof v.type === "string" && isNum(v.x) && isNum(v.z);
const isLink = (v: unknown) => isObject(v) && isNum(v.id);
const isCounts = (v: unknown) => isObject(v) && Object.values(v).every(isNum);

/** Lists a save must have, lists and records it may have, each with what every entry must be. */
const LISTS: Array<[key: string, required: boolean, entry: (v: unknown) => boolean]> = [
  ["deposits", true, isPair],
  ["branches", true, isPair],
  ["felled", true, isNum],
  ["machines", true, isPlaced],
  ["cables", true, isLink],
  ["belts", false, isLink],
  ["pipes", false, isLink],
  ["rails", false, isObject],
  ["structures", false, Array.isArray],
  ["cores", false, isNum],
  ["drones", false, () => true],
  ["trains", false, () => true],
  ["blueprints", false, isObject],
  ["rovers", false, isObject],
  ["pins", false, isObject],
];
const RECORDS = ["gear", "tech", "campaign", "spawns", "access", "operators"];

/** Why `raw` is not a room save this game can load (null: it is one). */
export function saveProblem(raw: unknown): string | null {
  if (!isObject(raw)) return "no contiene una partida";
  if (!Number.isInteger(raw.v) || !LOADABLE_VERSIONS.includes(raw.v as number))
    return `versión de guardado no compatible (${String(raw.v)})`;
  for (const [key, required, entry] of LISTS) {
    const list = raw[key];
    if (list === undefined && !required) continue;
    if (!Array.isArray(list) || !list.every(entry)) return `datos dañados en «${key}»`;
  }
  if (!isObject(raw.next) || !isNum(raw.next.machine) || !isNum(raw.next.cable)) return "datos dañados en «next»";
  if (!isObject(raw.players) || !Object.values(raw.players).every(isCounts)) return "datos dañados en «players»";
  for (const key of RECORDS) if (raw[key] !== undefined && !isObject(raw[key])) return `datos dañados en «${key}»`;
  if (raw.day !== undefined && !isNum(raw.day)) return "datos dañados en «day»";
  return null;
}

/**
 * Read an exported room (or a bare save, named after its file): strict about the shape, so a damaged or foreign file
 * is refused with the reason instead of loading half a world. Throws an Error with a message for the player.
 */
export function readSaveFile(text: string, fallbackName = ""): { room: string; save: RoomSave } {
  if (text.length > MAX_SAVE_BYTES) throw new Error("El archivo es demasiado grande para ser una partida.");
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("El archivo no es un JSON válido.");
  }
  const wrapped = isObject(raw) && raw.format === SAVE_FILE;
  const save = wrapped ? (raw as Json).save : raw;
  const name = wrapped ? (raw as Json).room : fallbackName;
  const problem = saveProblem(save);
  if (problem) throw new Error(`No es una partida de Estrato válida: ${problem}.`);
  if (typeof name !== "string" || !name.trim()) throw new Error("La partida no indica a qué sala pertenece.");
  return { room: sanitizeRoom(name), save: save as RoomSave };
}

/**
 * A save brought to one device: no password and no name owned by anyone else. What each server operator parked goes
 * back under their name, so whoever plays locally with that name picks it up (as saves before v20 do); what the local
 * operator parked stays theirs.
 */
export function localized(s: RoomSave): RoomSave {
  const names = s.operators ?? {};
  const byName = <T>(parked: Record<string, T> | undefined): Record<string, T> | undefined =>
    parked && Object.fromEntries(Object.entries(parked).map(([k, v]) => [k === LOCAL_KEY ? k : (names[k] ?? k), v]));
  const mine = names[LOCAL_KEY];
  const { access: _, operators: __, ...rest } = s;
  return {
    ...rest,
    players: byName(s.players) ?? {},
    ...(s.gear ? { gear: byName(s.gear) } : {}),
    ...(s.spawns ? { spawns: byName(s.spawns) } : {}),
    ...(mine ? { operators: { [LOCAL_KEY]: mine } } : {}),
  };
}
