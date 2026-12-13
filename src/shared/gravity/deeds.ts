import type { StructureState } from "../data/structures";
import type { MachineState } from "../net/protocol";
import { deckUnder, heldDecks } from "./levitation";

/** What the phase 7 objectives read of the world (server/campaign/detect.ts). */
interface Seen {
  machines: MachineState[];
  structures: Iterable<Partial<StructureState>>;
}
export const REQUIRED_DECKS = 4;
/** Suspended industry: held decks and a machine at work standing on one. */
export function levitating(w: Seen): boolean {
  const structures = [...w.structures].filter((s): s is StructureState => s.id !== undefined);
  const held = heldDecks(structures, w.machines);
  if (held.size < REQUIRED_DECKS) return false;
  return w.machines.some((m) => m.working && m.type !== "grav_anchor" && held.has(deckUnder(m, structures)?.id ?? -1));
}
/** Materials moved by gravity: a coupler pair that delivered. */
export const weightless = (w: Seen) => w.machines.some((m) => m.type === "grav_coupler" && m.stored > 0);
