import { expect, test } from "bun:test";
import { heldItems, inventoryItem, previewItem, type Selection } from "../../src/client/holo/pages/context";
import { MACHINES } from "../../src/shared/data/machines";

test("the inventory page only lists items held and falls back to the first one when the selection runs out", () => {
  const sel: Selection = {
    page: "inventory",
    category: "extraction",
    recipe: "extractor",
    item: "logs",
    search: "",
    searching: false,
    machine: null,
  };
  const inv = { logs: 0, cable: 3, ferrite_ore: 2 };
  expect(heldItems(inv)).toEqual(["ferrite_ore", "cable"]);
  expect(inventoryItem(sel, inv)).toBe("ferrite_ore");
  expect(sel.item).toBe("ferrite_ore");
  expect(inventoryItem(sel, { ...inv, cable: 3 })).toBe("ferrite_ore"); // keeps a valid selection
  expect(previewItem(sel, { inventory: {}, machineById: () => undefined })).toBeNull(); // empty: no hologram
});

test("every item mouth sits at belt height, clear of grass", () => {
  for (const def of Object.values(MACHINES))
    for (const p of def.ports) expect([def.type, p.y]).toEqual([def.type, 0.9]);
});
