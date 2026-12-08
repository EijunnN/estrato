import { QUEUE_MAX, RECIPE_BY_ID, type Recipe } from "../../shared/data/recipes";
import type { Inventory, QueueState } from "../../shared/net/protocol";

/**
 * One player's fabrication queue. Inputs are taken when a job is queued (so the
 * same ore can't be promised twice) and refunded if it is cancelled; jobs finish
 * one after another, in order.
 */
export class CraftQueue {
  private readonly jobs: Recipe[] = [];
  private elapsed = 0;

  /** Queue up to `count` units, as many as the inventory affords. Returns how many were queued. */
  enqueue(inv: Inventory, recipeId: string, count: number): number {
    const r = RECIPE_BY_ID.get(recipeId);
    if (!r) return 0;
    let queued = 0;
    const want = Math.max(1, Math.min(Math.floor(count) || 1, QUEUE_MAX));
    while (queued < want && this.jobs.length < QUEUE_MAX && affordable(inv, r)) {
      for (const [item, n] of entries(r.inputs)) inv[item] = (inv[item] ?? 0) - n;
      this.jobs.push(r);
      queued++;
    }
    return queued;
  }

  /** Cancel the job at `slot`, refunding its inputs. */
  cancel(inv: Inventory, slot: number): boolean {
    const r = this.jobs[slot];
    if (!r) return false;
    this.jobs.splice(slot, 1);
    if (slot === 0) this.elapsed = 0;
    for (const [item, n] of entries(r.inputs)) inv[item] = (inv[item] ?? 0) + n;
    return true;
  }

  /** Advance; returns the recipes finished during this step. */
  tick(dt: number): Recipe[] {
    const done: Recipe[] = [];
    let left = dt;
    while (this.jobs[0] && left > 0) {
      const head = this.jobs[0];
      const step = Math.min(left, head.seconds - this.elapsed);
      this.elapsed += step;
      left -= step;
      if (this.elapsed >= head.seconds - 1e-6) {
        done.push(head);
        this.jobs.shift();
        this.elapsed = 0;
      }
    }
    return done;
  }

  /** Cancel every job, refunding all inputs (the player left). */
  refundAll(inv: Inventory) {
    while (this.jobs.length) this.cancel(inv, this.jobs.length - 1);
  }

  /** Inputs held by queued jobs. */
  pending(): Inventory {
    const out: Inventory = {};
    for (const r of this.jobs) for (const [item, n] of entries(r.inputs)) out[item] = (out[item] ?? 0) + n;
    return out;
  }

  get busy() {
    return this.jobs.length > 0;
  }

  state(): QueueState {
    return { jobs: this.jobs.map((r) => r.id), elapsed: this.elapsed };
  }
}

function affordable(inv: Inventory, r: Recipe): boolean {
  return entries(r.inputs).every(([item, n]) => (inv[item] ?? 0) >= n);
}

function entries<K extends string>(cost: Partial<Record<K, number>>): [K, number][] {
  return Object.entries(cost) as [K, number][];
}
