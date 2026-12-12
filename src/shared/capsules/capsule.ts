import type { Inventory } from "../net/protocol";
import type { CapsuleSite } from "./sites";

/**
 * A capsule's progress in a room, shared by the whole team: parts handed over, seconds its socket has been fed
 * (`link`: the machine feeding it now), and once open, the recipes its black box offers and the one the team picked
 * ("core": none was left, it gave a Stratic Core instead).
 */
export interface CapsuleState {
  id: number;
  given: Inventory;
  charge: number;
  link?: number;
  /** The socket gets all the power it asks for right now. */
  fed?: boolean;
  open: boolean;
  offer: string[];
  pick: string | null;
}

export const freshCapsule = (id: number): CapsuleState => ({
  id,
  given: {},
  charge: 0,
  open: false,
  offer: [],
  pick: null,
});

type Entry = [item: keyof Inventory, need: number, got: number];

/** Each part a capsule asks for: [item, needed, handed over]. */
export const partsNeeded = (site: CapsuleSite, s: Pick<CapsuleState, "given">): Entry[] =>
  (Object.entries(site.parts) as [keyof Inventory, number][]).map(([item, need]) => [
    item,
    need,
    Math.min(need, s.given[item] ?? 0),
  ]);

export const partsDone = (site: CapsuleSite, s: Pick<CapsuleState, "given">) =>
  partsNeeded(site, s).every(([, need, got]) => got >= need);
export const powerDone = (site: CapsuleSite, s: Pick<CapsuleState, "charge">) => s.charge >= site.seconds - 1e-6;

/** 0..1: how far its challenge is. */
export function capsuleProgress(site: CapsuleSite, s: CapsuleState): number {
  if (s.open) return 1;
  const parts = partsNeeded(site, s);
  const need = parts.reduce((n, [, k]) => n + k, 0);
  const got = parts.reduce((n, [, , k]) => n + k, 0);
  const shares = [need ? got / need : null, site.seconds ? Math.min(1, s.charge / site.seconds) : null];
  const used = shares.filter((v): v is number => v !== null);
  return used.length ? used.reduce((a, b) => a + b, 0) / used.length : 1;
}

export type CapsuleClientMsg =
  /** Hand over the parts it asks for (as many as the player carries). */
  | { t: "capsule_give"; id: number }
  /** Plug its socket into the nearest powered pole or machine (the server looks for it). */
  | { t: "capsule_power"; id: number }
  /** Pick one of the recipes its open black box offers. */
  | { t: "capsule_pick"; id: number; recipe: string };

export type CapsuleServerMsg =
  | { t: "capsules"; list: CapsuleState[] }
  /** The colony's alternative recipes; `by` and `recipe` when one was just picked. */
  | { t: "alts"; list: string[]; by?: string; recipe?: string }
  | { t: "capsule_result"; ok: boolean; reason?: string };
