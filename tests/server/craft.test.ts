import { expect, test } from "bun:test";
import { CraftQueue } from "../../src/server/state/CraftQueue";
import { RECIPE_BY_ID } from "../../src/shared/data/recipes";
import type { Inventory } from "../../src/shared/net/protocol";

const extractor = RECIPE_BY_ID.get("extractor")!;

test("queueing takes the inputs, finishing yields the output in order", () => {
  const inv: Inventory = { ferrite_ore: 70, branches: 30 };
  const q = new CraftQueue();
  expect(q.enqueue(inv, "extractor", 5)).toBe(2); // only two affordable
  expect(inv.ferrite_ore).toBe(70 - 2 * extractor.inputs.ferrite_ore!);
  expect(q.tick(extractor.seconds - 0.5)).toEqual([]);
  expect(q.tick(1).map((r) => r.id)).toEqual(["extractor"]);
  expect(q.state()).toEqual({ jobs: ["extractor"], elapsed: 0.5 });
});

test("cancelling refunds; unknown recipes and empty inventories queue nothing", () => {
  const inv: Inventory = { ferrite_ore: 30, branches: 9 };
  const q = new CraftQueue();
  expect(q.enqueue(inv, "nope", 1)).toBe(0);
  expect(q.enqueue(inv, "extractor", 1)).toBe(1);
  expect(q.enqueue(inv, "extractor", 1)).toBe(0);
  expect(q.cancel(inv, 0)).toBe(true);
  expect(inv).toEqual({ ferrite_ore: 30, branches: 9 });
  expect(q.busy).toBe(false);
});
