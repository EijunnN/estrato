import { expect, test } from "bun:test";
import {
  craftAction,
  craftRefusal,
  type HoloContext,
  heldItems,
  inventoryItem,
  previewItem,
  recipeById,
  type Selection,
} from "../../src/client/holo/pages/context";
import { FIRST_SELECTION } from "../../src/client/holo/pages/index";
import { techPage } from "../../src/client/holo/tech/techPage";
import { MACHINES } from "../../src/shared/data/machines";
import { STRUCTURE } from "../../src/shared/data/structures";
import { freshTech, type TechState } from "../../src/shared/data/tech";
import type { QueueState } from "../../src/shared/net/protocol";

test("the inventory page only lists items held and falls back to the first one when the selection runs out", () => {
  const sel: Selection = {
    page: "inventory",
    category: "extraction",
    recipe: "extractor",
    item: "logs",
    search: "",
    searching: false,
    machine: null,
    tech: "logistics",
    guide: 0,
  };
  const inv = { logs: 0, cable: 3, ferrite_ore: 2 };
  expect(heldItems(inv)).toEqual(["ferrite_ore", "cable"]);
  expect(inventoryItem(sel, inv)).toBe("ferrite_ore");
  expect(sel.item).toBe("ferrite_ore");
  expect(inventoryItem(sel, { ...inv, cable: 3 })).toBe("ferrite_ore"); // keeps a valid selection
  expect(previewItem(sel, { inventory: {}, machineById: () => undefined })).toBeNull(); // empty: no hologram
});

test("every item mouth sits at belt height, clear of grass (a lift's top one a floor higher)", () => {
  for (const def of Object.values(MACHINES))
    for (const p of def.ports) {
      const floor = def.type === "lift" && p.y > 2 ? STRUCTURE.FLOOR : 0;
      expect([def.type, p.y - floor]).toEqual([def.type, expect.closeTo(0.9, 9)]);
    }
});

test("the tech page picks nodes and starts what is available; locked blueprints cannot be queued and say why", () => {
  const tech: TechState = { ...freshTech(), unlocked: ["logistics"] };
  const sel: Selection = { ...FIRST_SELECTION, page: "tech" };
  const queue: QueueState = { jobs: [], elapsed: 0 };
  const ctx = { sel, tech, queue, inventory: { ferrite_ingot: 50, copper_ingot: 20, cable: 10 } } as HoloContext;
  expect(techPage.click("node:steam", ctx)).toBeNull();
  expect(techPage.click("research", ctx)).toBeNull(); // steam needs assembly first
  techPage.click("node:assembly", ctx);
  expect(sel.tech).toBe("assembly");
  expect(previewItem(sel, { inventory: {}, machineById: () => undefined })).toBe("assembler");
  expect(techPage.click("research", ctx)).toEqual({ t: "research", tech: "assembly" });
  const assembler = recipeById("assembler")!;
  expect(craftAction(assembler, 1, ctx)).toBeNull();
  sel.recipe = "assembler";
  expect(craftRefusal(ctx)).toBe("Requiere investigar: Ensamblaje y Electrónica");
  expect(craftAction(recipeById("belt")!, 2, ctx)).toEqual({ t: "craft", recipe: "belt", count: 2 });
  expect(craftAction(assembler, 1, { ...ctx, tech: { ...tech, sandbox: true } })).toEqual({
    t: "craft",
    recipe: "assembler",
    count: 1,
  });
});
