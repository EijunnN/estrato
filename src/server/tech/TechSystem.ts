import { ITEMS, type ItemId } from "../../shared/data/items";
import { RECIPE_BY_ID } from "../../shared/data/recipes";
import {
  isTechId,
  recipeUnlocked,
  sanitizeTech,
  stillNeeded,
  TECH_BY_ID,
  type TechId,
  type TechState,
  techAvailable,
  techComplete,
} from "../../shared/data/tech";
import { t } from "../../shared/i18n/t";
import type { ClientMsg, ServerMsg } from "../../shared/net/protocol";
import type { ServerPlayer } from "../state/players";

type TechMsg = Extract<ClientMsg, { t: "research" }>;

/** What research needs from the room. */
export interface TechDeps {
  send(p: ServerPlayer, msg: ServerMsg): void;
  broadcast(msg: ServerMsg): void;
  syncInventory(p: ServerPlayer): void;
}

/** Where belts into a research nexus deliver (see beltIo.ts). */
export interface ResearchSink {
  /** How many more of `item` the active research takes. */
  needs(item: ItemId): number;
  /** Deliver one `item` that arrived by belt; true if it was taken. */
  deliver(item: ItemId): boolean;
}

/** Seconds between progress updates while belts deliver. */
const FLUSH = 0.25;

/**
 * The room's shared research (shared/data/tech.ts): which technology is active,
 * what has been delivered to each one started and what is unlocked. Every
 * nexus in the room feeds the same research, by hand (`contribute`) or by belt
 * (`deliver`); the delivery that completes a technology unlocks it for
 * everyone at once. In a sandbox room everything is unlocked from the start.
 */
export class TechSystem implements ResearchSink {
  state: TechState;
  private dirty = false;
  private flushIn = 0;

  constructor(
    private readonly d: TechDeps,
    sandbox = false,
  ) {
    this.state = sanitizeTech(undefined, sandbox);
  }

  handles(msg: ClientMsg): msg is TechMsg {
    return msg.t === "research";
  }

  handle(p: ServerPlayer, msg: TechMsg) {
    if (!isTechId(msg.tech)) return;
    if (!this.select(msg.tech)) this.d.send(p, { t: "built", ok: false, reason: t("plant.techUnavailable") });
  }

  /** Make an available technology the active research (what was delivered to others stays theirs). */
  select(id: TechId): boolean {
    if (!techAvailable(this.state, id)) return false;
    if (this.state.active === id) return true;
    this.state.active = id;
    this.publish();
    return true;
  }

  /** May this recipe be crafted now? */
  allowed(recipeId: string): boolean {
    const r = RECIPE_BY_ID.get(recipeId);
    return !r || recipeUnlocked(r, this.state);
  }

  /** Why a recipe may not be crafted ("" if it may). */
  refusal(recipeId: string): string {
    const tech = RECIPE_BY_ID.get(recipeId)?.tech;
    return tech && !this.allowed(recipeId) ? t("plant.techRequires", { name: TECH_BY_ID[tech].name }) : "";
  }

  needs(item: ItemId): number {
    return stillNeeded(this.state, item);
  }

  deliver(item: ItemId): boolean {
    if (this.add(item, 1, null) < 1) return false;
    this.dirty = true;
    return true;
  }

  /**
   * Hand over from a player's inventory what the active research still takes:
   * only `item`, or every material when null. Returns how many units went in.
   */
  contribute(p: ServerPlayer, item: ItemId | null): number {
    const active = this.state.active;
    if (!active) {
      this.d.send(p, { t: "built", ok: false, reason: t("plant.techPickFirst") });
      return 0;
    }
    const items = item ? [item] : (Object.keys(TECH_BY_ID[active].cost) as ItemId[]);
    let moved = 0;
    for (const it of items) {
      const n = Math.min(p.inventory[it] ?? 0, this.needs(it));
      if (n <= 0) continue;
      p.inventory[it] = (p.inventory[it] ?? 0) - n;
      moved += this.add(it, n, p.info.name);
    }
    if (moved <= 0) {
      const what = item ? ITEMS[item].name : t("plant.techNoMaterials");
      this.d.send(p, { t: "built", ok: false, reason: t("plant.techNeedsNot", { what }) });
      return 0;
    }
    this.d.syncInventory(p);
    this.publish();
    return moved;
  }

  /** Send batched belt progress. */
  tick(dt: number) {
    this.flushIn -= dt;
    if (!this.dirty || this.flushIn > 0) return;
    this.publish();
  }

  save(): TechState {
    return structuredClone(this.state);
  }

  /** A saved state wins over the flag the room was opened with (saves from before research keep that flag). */
  load(saved: Partial<TechState> | undefined) {
    if (saved) this.state = sanitizeTech(saved, this.state.sandbox);
  }

  /** Add up to `n` of `item` to the active research; completing it unlocks it. Returns how many were taken. */
  private add(item: ItemId, n: number, by: string | null): number {
    const id = this.state.active;
    const take = Math.min(n, this.needs(item));
    if (!id || take <= 0) return 0;
    const got = this.state.progress[id] ?? {};
    this.state.progress[id] = got;
    got[item] = (got[item] ?? 0) + take;
    if (techComplete(this.state, id)) this.unlock(id, by);
    return take;
  }

  grantExpansion(id: TechId) {
    if (this.state.unlocked.includes(id)) return;
    this.state.unlocked.push(id);
    this.publish();
    this.d.broadcast({ t: "techUnlocked", tech: id, by: null });
  }
  private unlock(id: TechId, by: string | null) {
    this.state.unlocked.push(id);
    delete this.state.progress[id];
    this.state.active = null;
    this.publish();
    this.d.broadcast({ t: "techUnlocked", tech: id, by });
  }

  private publish() {
    this.dirty = false;
    this.flushIn = FLUSH;
    this.d.broadcast({ t: "tech", tech: this.save() });
  }
}
