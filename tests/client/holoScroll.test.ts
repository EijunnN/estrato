import { expect, test } from "bun:test";
import type { HoloContext, Selection } from "../../src/client/holo/pages/context";
import { BLUEPRINTS } from "../../src/client/holo/pages/craft/blueprints";
import { REQ, requirementCells, requirements } from "../../src/client/holo/pages/craft/requirements";
import { craftPage } from "../../src/client/holo/pages/craftPage";
import { FIRST_SELECTION } from "../../src/client/holo/pages/index";
import { ITEM_GRID } from "../../src/client/holo/pages/inventory/itemGrid";
import { inventoryPage } from "../../src/client/holo/pages/inventoryPage";
import type { HoloPointer } from "../../src/client/holo/pageTypes";
import { ITEMS, type ItemId } from "../../src/shared/data/items";
import { RECIPE_BY_ID, RECIPES } from "../../src/shared/data/recipes";
import { freshTech } from "../../src/shared/data/tech";

interface Call {
  fn: string;
  args: unknown[];
}

/** A HoloUI stand-in that records every draw call (and its regions) instead of painting. */
function recorder() {
  const calls: Call[] = [];
  const ctx = new Proxy({}, { get: () => () => ({ width: 0 }), set: () => true });
  const ui = new Proxy({ hover: null, ctx } as Record<string, unknown>, {
    get(t, k: string) {
      if (k in t) return t[k];
      return (...args: unknown[]) => {
        calls.push({ fn: k, args });
        return k === "wrap" ? Number(args[2]) + Number(args[4]) : false;
      };
    },
  });
  return { ui, calls };
}

function context(sel: Selection, inventory: Partial<Record<ItemId, number>> = {}) {
  const { ui, calls } = recorder();
  const c = {
    ui,
    sel,
    inventory,
    queue: { jobs: [], elapsed: 0 },
    tech: freshTech(),
    time: 0,
  } as unknown as HoloContext;
  return { c, calls };
}

/** Regions drawn with this prefix: [id, y, bottom]. */
const regions = (calls: Call[], prefix: string) =>
  calls
    .filter((k) => k.fn === "region" && String(k.args[0]).startsWith(prefix))
    .map((k) => [String(k.args[0]), Number(k.args[2]), Number(k.args[2]) + Number(k.args[4])] as const);

const wheel = (steps: number, x: number, y: number) => ({ x, y, wheel: steps }) as HoloPointer;

test("FABRICAR: Logística's 14 blueprints scroll inside y 136..656 and go back to the top on another category", () => {
  const sel: Selection = { ...FIRST_SELECTION, allPlans: true, category: "logistics" };
  const logistics = RECIPES.filter((r) => r.category === "logistics");
  expect(logistics.length).toBeGreaterThanOrEqual(14);
  let { c, calls } = context(sel);
  craftPage.draw(c);
  let cards = regions(calls, "recipe:");
  expect(cards.length).toBeLessThan(logistics.length);
  for (const [, top, bottom] of cards) expect([top >= 136, bottom <= 656]).toEqual([true, true]);
  expect(regions(calls, "plans:").map(([id]) => id)).toEqual(["plans:up", "plans:down"]);
  // The wheel over the list takes it to the end: the last blueprint shows, still inside the column.
  expect(craftPage.pointer?.(c, wheel(40, 400, 300))).toEqual({ redraw: true });
  ({ c, calls } = context(sel));
  craftPage.draw(c);
  cards = regions(calls, "recipe:");
  expect(cards.at(-1)?.[0]).toBe(`recipe:${logistics.at(-1)?.id}`);
  for (const [, top, bottom] of cards) expect([top >= 136, bottom <= 656]).toEqual([true, true]);
  craftPage.click("plans:up", c);
  expect(BLUEPRINTS.first).toBe(BLUEPRINTS.max - 1);
  expect(craftPage.pointer?.(c, wheel(3, 1000, 300))).toEqual({ redraw: false }); // not over the list
  // Another category (or a search) starts from the top.
  craftPage.click("cat:power", c);
  ({ c, calls } = context(sel));
  craftPage.draw(c);
  expect(regions(calls, "recipe:")[0]).toEqual([`recipe:${RECIPES.find((r) => r.category === "power")?.id}`, 136, 228]);
  craftPage.pointer?.(c, wheel(5, 400, 300));
  sel.search = "a";
  ({ c, calls } = context(sel));
  craftPage.draw(c);
  expect(BLUEPRINTS.first).toBe(0);
});

test("REQUISITOS with 4 or 5 ingredients turns into a 2-column grid that ends above the buttons (y 530)", () => {
  for (const id of ["manufacturer", "reactor", "radar_tower", "assembler", "smelter"]) {
    const r = RECIPE_BY_ID.get(id)!;
    const n = Object.keys(r.inputs).length;
    const cells = requirementCells(n);
    for (const k of cells)
      expect([k.y >= REQ.TOP, k.y + k.h <= (n >= 4 ? REQ.BOTTOM : 522), k.x + k.w <= REQ.X + REQ.W]).toEqual([
        true,
        true,
        true,
      ]);
    const { c, calls } = context({ ...FIRST_SELECTION, recipe: id }, { ferrite_ingot: 3 });
    requirements(c, r);
    // Nothing it draws reaches past y 522 (text: half its size below its middle).
    for (const k of calls) {
      const y = Number(k.args[["text", "itemIcon", "region"].includes(k.fn) ? 2 : 1]);
      const style = k.args[3] as { size?: number } | undefined;
      const bottom =
        k.fn === "text"
          ? y + (style?.size ?? 18) / 2
          : k.fn === "region"
            ? y + Number(k.args[4])
            : y + Number(k.args[3]);
      if (k.fn !== "text" || !String(k.args[0]).startsWith("REQUISITOS"))
        expect([id, k.fn, bottom <= 522]).toEqual([id, k.fn, true]);
    }
    if (n >= 4) expect(new Set(cells.map((k) => k.x)).size).toBe(2);
  }
});

test("INVENTARIO: 25+ kinds of items scroll a row at a time inside y 136..656 and stay in range as they run out", () => {
  const ids = (Object.keys(ITEMS) as ItemId[]).slice(0, 30);
  const sel: Selection = { ...FIRST_SELECTION, page: "inventory", item: ids[0]! };
  const full = Object.fromEntries(ids.map((id) => [id, 5]));
  let { c, calls } = context(sel, full);
  inventoryPage.draw(c);
  let slots = regions(calls, "item:");
  expect(slots.length).toBeLessThan(ids.length);
  for (const [, top, bottom] of slots) expect([top >= 136, bottom <= 656]).toEqual([true, true]);
  inventoryPage.pointer?.(c, wheel(20, 200, 400));
  ({ c, calls } = context(sel, full));
  inventoryPage.draw(c);
  slots = regions(calls, "item:");
  expect(ITEM_GRID.first).toBe(ITEM_GRID.max);
  expect(slots.map(([id]) => id)).toContain(`item:${ids.at(-1)}`);
  for (const [, top, bottom] of slots) expect([top >= 136, bottom <= 656]).toEqual([true, true]);
  inventoryPage.click("items:up", c);
  expect(ITEM_GRID.first).toBe(ITEM_GRID.max - 1);
  // Most of it used up: back in range, everything on screen, no scrollbar.
  ({ c, calls } = context(sel, Object.fromEntries(ids.slice(0, 6).map((id) => [id, 1]))));
  inventoryPage.draw(c);
  expect([ITEM_GRID.first, regions(calls, "item:").length, regions(calls, "items:").length]).toEqual([0, 6, 0]);
});
