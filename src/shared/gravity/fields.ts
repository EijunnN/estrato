import { EN_FIELD_MODES } from "../i18n/catalog/en/world/gravityModes";
import { localize } from "../i18n/localize";
import type { MachineState } from "../net/protocol";

/** What a gravity machine keeps besides the usual: a field generator's mode and reach, a coupler's partner. */
export interface GravityFields {
  /** Field generator: 0 normal (off), 1 reduced, 2 near zero, 3 industrial lift. */
  field?: 0 | 1 | 2 | 3;
  /** Field generator: its radius (m), FIELD.MIN..FIELD.MAX. */
  reach?: number;
  /** Coupler (sending): the receiver it feeds now (null: none in reach on its channel). */
  partner?: number | null;
  /** Coupler: how far its partner is, as a share of COUPLER.RANGE; anchor: its load 0..1 (what their draw follows). */
  span?: number;
  /** Stands on a floating deck no anchor holds now: locked in place and paused until one has power again. */
  adrift?: boolean;
}
/** Couplers: reach between partners (m), items a second at full power, channels. */
export const COUPLER = { RANGE: 120, RATE: 8, CHANNELS: 8 } as const;
export const FIELD = { MIN: 8, MAX: 32, STEP: 4, DEFAULT: 16 } as const;
export const FIELD_MODES = [
  { name: "Gravedad normal", gravity: 1, load: 0 },
  { name: "Gravedad reducida", gravity: 0.38, load: 0.45 },
  { name: "Gravedad casi cero", gravity: 0.08, load: 1 },
  { name: "Sustentación industrial", gravity: 0.2, load: 0.75 },
] as const;
type Field = Pick<MachineState, "type" | "field" | "reach" | "span">;
// The mode names follow the language: each mode is localized in place, by its index.
const MODES_BY_INDEX: Record<string, { name: string }> = Object.fromEntries(FIELD_MODES.map((m, i) => [i, m]));
localize("gravity.modes", MODES_BY_INDEX, { en: EN_FIELD_MODES }, ["name"]);
export const fieldMode = (m: Field) => FIELD_MODES[m.field ?? 0] ?? FIELD_MODES[0];
export const fieldReach = (m: Field) => Math.min(FIELD.MAX, Math.max(FIELD.MIN, m.reach ?? FIELD.DEFAULT));
/** Share of its 2.4 MW a field generator draws: by the area it covers and how hard the mode bends gravity. */
export const fieldLoad = (m: Field) =>
  m.type === "gravity_field"
    ? fieldMode(m).load * (fieldReach(m) / FIELD.MAX) ** 2
    : m.type === "grav_coupler"
      ? 0.25 + 0.75 * Math.min(1, m.span ?? 1) // farther partners cost more
      : m.type === "grav_anchor"
        ? 0.25 + 0.75 * Math.min(1, m.span ?? 0) // by the decks it holds and the conduits it drives
        : 1;
/** A setting from a save or the network made safe. */
export const sanitizeField = (v: unknown): 0 | 1 | 2 | 3 => (v === 1 || v === 2 || v === 3 ? v : 0);
export const sanitizeReach = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v)
    ? Math.min(FIELD.MAX, Math.max(FIELD.MIN, Math.round(v / FIELD.STEP) * FIELD.STEP))
    : FIELD.DEFAULT;
/** Gravity (1: normal) at a point: the lowest of the working fields that reach it. */
export function gravityAt(fields: Iterable<Field & Pick<MachineState, "x" | "z" | "working">>, x: number, z: number) {
  let g = 1;
  for (const m of fields)
    if (m.type === "gravity_field" && m.working && Math.hypot(m.x - x, m.z - z) <= fieldReach(m))
      g = Math.min(g, fieldMode(m).gravity);
  return g;
}
