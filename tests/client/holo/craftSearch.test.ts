import { expect, test } from "bun:test";
import { fitSize, MIN_FONT, type TextStyle } from "../../../src/client/holo/HoloUI";
import { type HoloContext, searchMatch, visibleRecipes } from "../../../src/client/holo/pages/context";
import { craftPage, LOCKED_BOX } from "../../../src/client/holo/pages/craftPage";
import { FIRST_SELECTION } from "../../../src/client/holo/pages/index";
import { RECIPES } from "../../../src/shared/data/recipes";
import { freshTech, recipeUnlocked } from "../../../src/shared/data/tech";

const found = (search: string) => visibleRecipes({ ...FIRST_SELECTION, search }).map((r) => r.output);

test("FABRICAR's search ignores accents and finds machines by what they make", () => {
  expect(found("polimero")).toContain("refinery");
  expect(found("circuito")).toContain("assembler");
  expect(found("bastidor")).toContain("manufacturer");
  expect(found("orbital")).toContain("manufacturer");
  expect(found("lingote")).toContain("smelter");
  expect(found("tuberia")).toContain("pipe");
  expect(found("TUBERÍA")).toEqual(found("tuberia"));
  const refinery = RECIPES.find((r) => r.output === "refinery")!;
  expect(searchMatch(refinery, "polimero")).toEqual({ rank: 1, product: "Polímero industrial" });
  expect(searchMatch(refinery, "refineria")).toEqual({ rank: 0 }); // by its own name: no "Produce" line
  expect(found("refineria")[0]).toBe("refinery"); // a blueprint named like the search comes first
});

test("a fitted label shrinks to fit, never below the minimum font", () => {
  expect(fitSize(20, 300, 346)).toBe(20);
  expect(fitSize(20, 400, 346)).toBe(17);
  expect(fitSize(20, 2000, 346)).toBe(MIN_FONT);
  expect(fitSize(9, 400, 100)).toBe(9); // already smaller than the minimum: left alone
});

interface Drawn {
  s: string;
  x: number;
  y: number;
  st: TextStyle;
}

/** Draw FABRICAR with `recipe` selected over a HoloUI stand-in that records every text instead of painting it. */
function drawCraft(recipe: string): Drawn[] {
  const texts: Drawn[] = [];
  const ctx = new Proxy({}, { get: () => () => ({ width: 0 }), set: () => true });
  const ui = new Proxy({ hover: null, ctx } as Record<string, unknown>, {
    get(t, k: string) {
      if (k in t) return t[k];
      return (...a: unknown[]) => {
        if (k === "text")
          texts.push({ s: String(a[0]), x: Number(a[1]), y: Number(a[2]), st: (a[3] ?? {}) as TextStyle });
        return k === "wrap" ? Number(a[2]) + Number(a[4]) : false;
      };
    },
  });
  const c = {
    ui,
    sel: { ...FIRST_SELECTION, allPlans: true, recipe },
    inventory: {},
    queue: { jobs: [], elapsed: 0 },
    tech: freshTech(),
    time: 0,
  } as unknown as HoloContext;
  craftPage.draw(c);
  return texts;
}

test("a locked blueprint says what it needs on two lines kept inside its box", () => {
  const { x, y, w, h } = LOCKED_BOX;
  const jetpack = drawCraft("jetpack").filter((t) => t.y > y && t.y < y + h && t.x > x && t.x < x + w);
  expect(jetpack.map((t) => t.s)).toEqual(["REQUIERE INVESTIGACIÓN", "ENERGÍA SOLAR Y PROPULSIÓN"]);
  const offenders: string[] = [];
  for (const r of RECIPES.filter((r) => !recipeUnlocked(r, freshTech()))) {
    for (const t of drawCraft(r.id).filter((t) => t.y > y && t.y < y + h && t.x > x && t.x < x + w)) {
      const half = (t.st.maxW ?? Number.POSITIVE_INFINITY) / 2;
      if (t.st.align !== "center" || t.x - half < x || t.x + half > x + w) offenders.push(`${r.id}: ${t.s}`);
    }
  }
  expect(offenders).toEqual([]);
});
