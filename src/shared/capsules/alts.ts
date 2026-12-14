import type { ItemId } from "../data/items";
import { ASSEMBLING } from "../data/production/assembling";
import type { Producer } from "../data/production/itemSource";
import { MANUFACTURING } from "../data/production/manufacturing";
import { REFINING } from "../data/production/refining";
import { mulberry32 } from "../util/math";

/** An alternative recipe: locked until a crashed capsule's black box gives it to the colony. */
export interface AltDef {
  id: string;
  machine: Producer;
  name: string;
  output: ItemId;
}

const of = (machine: Producer, list: readonly { id: string; name?: string; output: ItemId; alt?: boolean }[]) =>
  list
    .filter((r) => r.alt)
    .map(
      (r): AltDef => ({
        ...{ id: r.id, machine, output: r.output },
        // Read through the recipe so the name follows the language.
        get name() {
          return r.name ?? r.id;
        },
      }),
    );

export const ALTS: AltDef[] = [
  ...of("assembler", ASSEMBLING),
  ...of("refinery", REFINING),
  ...of("manufacturer", MANUFACTURING),
];
const BY_ID = new Map(ALTS.map((a) => [a.id, a]));

export const altDef = (id: unknown): AltDef | undefined => (typeof id === "string" ? BY_ID.get(id) : undefined);
export const isAlt = (id: unknown): id is string => !!altDef(id);

/** May a recipe be picked? Anything that is not an alternative, or one the colony has (all of them in a sandbox). */
export const altUnlocked = (id: string, unlocked: Iterable<string>, sandbox = false) =>
  !isAlt(id) || sandbox || [...unlocked].includes(id);

/** How many recipes a black box offers. */
export const OFFER = 3;

/** The recipes capsule `id` offers: up to OFFER of those still locked, the same for everyone (seeded shuffle). */
export function altOffer(seed: number, id: number, unlocked: Iterable<string>): string[] {
  const have = new Set(unlocked);
  const left = ALTS.filter((a) => !have.has(a.id)).map((a) => a.id);
  const rand = mulberry32((seed ^ Math.imul(id, 0x9e3779b1)) >>> 0);
  for (let i = left.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [left[i], left[j]] = [left[j] as string, left[i] as string];
  }
  return left.slice(0, OFFER);
}
