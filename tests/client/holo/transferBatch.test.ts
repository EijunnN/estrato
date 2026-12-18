import { afterEach, expect, test } from "bun:test";
import {
  BATCH_TYPES,
  batch,
  batchAmount,
  batchClick,
  batchCount,
  batchTag,
  batchTake,
} from "../../../src/client/holo/pages/tools/transferBatch";
import { blankMachine } from "../../../src/server/machines/consumers";

afterEach(() => {
  batch.mode = "all";
});

test("batchAmount: 1, 10 and 50 at most what there is and what fits; half at least one; all leaves it to the server", () => {
  expect([batchAmount("1", 697), batchAmount("10", 697), batchAmount("50", 697)]).toEqual([1, 10, 50]);
  expect([batchAmount("10", 4), batchAmount("50", 697, 20), batchAmount("1", 0)]).toEqual([4, 20, 0]);
  expect([batchAmount("half", 697), batchAmount("half", 1), batchAmount("half", 0)]).toEqual([348, 1, 0]);
  expect(batchAmount("half", 697, 100)).toBe(100);
  expect([batchAmount("all", 697), batchAmount("all", 0, 5)]).toEqual([undefined, undefined]);
});

test("the lot is picked from the bar, kept across machines, and shown on the buttons and in what a click sends", () => {
  expect(batch.mode).toBe("all");
  expect(batchClick("op:take")).toBe(false);
  const storage = blankMachine({ id: 3, type: "storage", x: 0, z: 0, rot: 0, hue: 0, node: null, recipe: null });
  storage.items = { logs: 30 };
  const smelter = blankMachine({ id: 4, type: "smelter", x: 0, z: 0, rot: 0, hue: 0, node: null, recipe: null });
  smelter.input = { ferrite_ore: 55 };
  const inv = { logs: 697, ferrite_ore: 697 };
  expect([batchTag("withdraw", storage, "logs", inv), batchCount("withdraw", storage, "logs", inv)]).toEqual([
    "",
    undefined,
  ]);
  expect(batchClick("batch:10")).toBe(true);
  expect(batchTag("withdraw", storage, "logs", inv)).toBe("×10");
  expect(batchTag("load", smelter, "ferrite_ore", inv)).toBe("×5"); // only 5 fit (60)
  expect(batchCount("load", smelter, "ferrite_ore", inv)).toBe(5);
  expect(batchTake(37)).toBe(10);
  batchClick("batch:half");
  expect([batchTag("store", storage, "logs", inv), batchCount("withdraw", storage, "logs", inv)]).toEqual(["½", 15]);
  smelter.input = { ferrite_ore: 60 };
  expect(batchCount("load", smelter, "ferrite_ore", inv)).toBeNull(); // full: the click does nothing
  batchClick("batch:all");
  expect([batchTake(37), batchCount("take", smelter, null, inv)]).toEqual([37, undefined]);
  expect(BATCH_TYPES.has("thermal")).toBe(true);
  expect(BATCH_TYPES.size).toBe(21);
  expect([...BATCH_TYPES]).toEqual(
    expect.arrayContaining([
      "storage2",
      "storage3",
      "storage4",
      "fusion",
      "annihilator",
      "deep_drill",
      "cryostat",
      "cooling_tower",
      "accelerator",
      "containment",
      "quantum_fab",
    ]),
  );
});
