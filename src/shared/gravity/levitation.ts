import { pieceTop, type StructureState } from "../data/structures";
import { t } from "../i18n/t";
import type { MachineState } from "../net/protocol";

/**
 * Anchors: how far one holds floating decks and drives conduits (m), how many decks it holds, how high a deck placed
 * on its own floats, and the metres of conduit that load it fully.
 */
export const ANCHOR = { RANGE: 48, PIECES: 24, ALTITUDE: 12, CONDUIT_M: 400 } as const;
/** Why a floating deck needs an anchor. */
export const NO_ANCHOR = () => t("build.noAnchor");

type Anchor = Pick<MachineState, "id" | "type" | "x" | "z"> & { working?: boolean };
type Piece = Pick<StructureState, "id" | "type" | "x" | "z">;

/**
 * The floating decks that are held up now: every working anchor, in the order they were built, holds the PIECES
 * decks nearest to it within RANGE that no other holds yet. The same on server and client. A deck nobody holds does
 * not fall: it locks where it is (the emergency protocol) until an anchor has power for it again.
 */
export const heldDecks = (structures: Iterable<Piece>, machines: Iterable<Anchor>) =>
  holdings(structures, machines).held;

/** The same, with how many decks each working anchor holds (what its draw follows). */
export function holdings(structures: Iterable<Piece>, machines: Iterable<Anchor>) {
  const decks = [...structures].filter((s) => s.type === "grav_foundation");
  const held = new Set<number>();
  const by = new Map<number, number>();
  if (!decks.length) return { held, by };
  const anchors = [...machines].filter((m) => m.type === "grav_anchor" && m.working).sort((a, b) => a.id - b.id);
  for (const a of anchors) {
    const near = decks
      .filter((s) => !held.has(s.id))
      .map((s) => ({ id: s.id, d: Math.hypot(s.x - a.x, s.z - a.z) }))
      .filter((s) => s.d <= ANCHOR.RANGE)
      .sort((p, q) => p.d - q.d || p.id - q.id);
    for (const s of near.slice(0, ANCHOR.PIECES)) held.add(s.id);
    by.set(a.id, Math.min(near.length, ANCHOR.PIECES));
  }
  return { held, by };
}

/** May one more floating deck go at `at`? Only if an anchor would hold it without letting go of any other. */
export function holdable(at: { x: number; z: number }, structures: Piece[], machines: Anchor[]): boolean {
  const before = heldDecks(structures, machines);
  const after = heldDecks([...structures, { id: Number.MAX_SAFE_INTEGER, type: "grav_foundation", ...at }], machines);
  return after.has(Number.MAX_SAFE_INTEGER) && after.size === before.size + 1;
}

/** The floating deck a machine stands on (null: the ground, or any other floor). */
export function deckUnder(m: Pick<MachineState, "x" | "z" | "y">, structures: Iterable<StructureState>) {
  if (m.y === undefined) return null;
  for (const s of structures)
    if (s.type === "grav_foundation" && Math.abs(s.y - m.y) < 0.05 && pieceTop(s, m.x, m.z, 0.5) !== null) return s;
  return null;
}
