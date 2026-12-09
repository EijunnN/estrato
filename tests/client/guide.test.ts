import { expect, test } from "bun:test";
import { ANIM, drawGuideAnim } from "../../src/client/holo/guide/guideAnim";
import { guidePage, stepGuide } from "../../src/client/holo/guide/guidePage";
import { GUIDES } from "../../src/client/holo/guide/guides";
import type { HoloUI } from "../../src/client/holo/HoloUI";
import type { HoloContext } from "../../src/client/holo/pages/context";
import { FIRST_SELECTION } from "../../src/client/holo/pages/index";
import { freshTech, TECH_BY_ID } from "../../src/shared/data/tech";

/** A 2D context that accepts every call and records how many draws it got and any non-finite number passed. */
function fakeCtx() {
  const seen = { draws: 0, bad: [] as string[] };
  const ctx: object = new Proxy(
    {},
    {
      get:
        (_, key) =>
        (...args: unknown[]) => {
          if (key === "fill" || key === "stroke" || key === "fillRect" || key === "strokeRect") seen.draws++;
          if (args.some((a) => typeof a === "number" && !Number.isFinite(a))) seen.bad.push(String(key));
          return ctx;
        },
      set: () => true,
    },
  );
  return { ctx: ctx as CanvasRenderingContext2D, seen };
}

/** A guide page context over a fake HoloUI whose clickable regions are recorded. */
function guideCtx() {
  const { ctx, seen } = fakeCtx();
  const regions: string[] = [];
  const texts: string[] = [];
  const ui = new Proxy(
    { ctx },
    {
      get: (t, key) =>
        key === "ctx"
          ? t.ctx
          : key === "region"
            ? (id: string) => regions.push(id) < 0
            : key === "text"
              ? (s: string) => texts.push(s)
              : () => 0,
    },
  ) as unknown as HoloUI;
  const c = { ui, sel: { ...FIRST_SELECTION, page: "guide" }, tech: freshTech(), time: 0 } as HoloContext;
  return { c, regions, texts, seen };
}

test("there are eleven guides, each with its schematic, a tag and the three points", () => {
  expect(GUIDES).toHaveLength(11);
  expect(new Set(GUIDES.map((g) => g.anim)).size).toBe(11);
  for (const g of GUIDES) {
    expect([g.title, g.tag, g.what, g.how, g.why].every((s) => s.length > 0)).toBe(true);
    if (g.tech) expect(TECH_BY_ID[g.tech]).toBeDefined();
  }
});

test("the GUÍA page lists every guide, opens one by click and steps with the wheel (wrapping)", () => {
  const { c, regions, texts } = guideCtx();
  guidePage.draw(c);
  expect(regions).toEqual(GUIDES.map((_, i) => `guide:${i}`));
  expect(texts).toContain(GUIDES[0]!.title.toUpperCase());
  expect(texts).not.toContain("NUEVA"); // nothing researched yet
  expect(guidePage.click("guide:7", c)).toBeNull();
  expect(c.sel.guide).toBe(7);
  stepGuide(c, 1);
  expect(c.sel.guide).toBe(8);
  stepGuide(c, 5);
  expect(c.sel.guide).toBe(2);
  stepGuide(c, -3);
  expect(c.sel.guide).toBe(10);
  expect(
    guidePage.pointer?.(c, {
      ...{ x: 0, y: 0, dx: 0, dy: 0, down: false, pressed: false },
      ...{ wheel: 1, hover: null, dt: 0.016, key: () => false },
    }),
  ).toEqual({ redraw: true });
  expect(c.sel.guide).toBe(0);
});

test("a guide whose technology was just researched shows NUEVA until it is read", () => {
  const { c, texts } = guideCtx();
  const i = GUIDES.findIndex((g) => g.tech === "drones");
  c.tech = { ...freshTech(), unlocked: ["drones"] };
  guidePage.draw(c);
  expect(texts).toContain("NUEVA");
  c.sel.guide = i;
  guidePage.draw(c); // read now
  texts.length = 0;
  c.sel.guide = 0;
  guidePage.draw(c);
  expect(texts).not.toContain("NUEVA");
});

test("every schematic draws at any moment of its loop without errors or broken numbers", () => {
  for (const g of GUIDES)
    for (const t of [0, 0.4, 1.7, 3.2, 6.5, 13.1, 47.9]) {
      const { ctx, seen } = fakeCtx();
      expect(() => drawGuideAnim(ctx, g.anim, t)).not.toThrow();
      expect([g.anim, seen.bad]).toEqual([g.anim, []]);
      expect(seen.draws).toBeGreaterThan(10);
    }
  expect(ANIM.x + ANIM.w).toBeLessThanOrEqual(1280 - 30);
});
