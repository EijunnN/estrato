import { afterEach, describe, expect, test } from "bun:test";
import { guidePage } from "../../../src/client/holo/guide/guidePage";
import type { HoloContext, Selection } from "../../../src/client/holo/pages/context";
import { craftPage } from "../../../src/client/holo/pages/craftPage";
import { FIRST_SELECTION } from "../../../src/client/holo/pages/index";
import { inventoryPage } from "../../../src/client/holo/pages/inventoryPage";
import { machinePage } from "../../../src/client/holo/pages/machinePage";
import { techPage } from "../../../src/client/holo/tech/techPage";
import { blankMachine } from "../../../src/server/machines/consumers";
import type { MachineType } from "../../../src/shared/data/machines";
import { freshTech } from "../../../src/shared/data/tech";
import { type Locale, setLocale } from "../../../src/shared/i18n/locale";
import { networkStats } from "../../../src/shared/rules/network";
import { spanishIn } from "../../shared/i18n/spanish";

afterEach(() => setLocale("es"));

const READ = /[A-Za-zÁÉÍÓÚáéíóúñ]{3}/;
/** Colours and ids a page also hands the terminal. */
const CODE = /^(rgba?\(|hsl|#|[a-z0-9_]+:|[a-z0-9]+_[a-z0-9_]+$)/;

/** A HoloUI stand-in that keeps every text a page hands it (labels, buttons, wrapped paragraphs) instead of painting. */
function recorder() {
  const said: string[] = [];
  const ctx = new Proxy({}, { get: () => () => ({ width: 0 }), set: () => true });
  const ui = new Proxy({ hover: null, ctx } as Record<string, unknown>, {
    get(target, k: string) {
      if (k in target) return target[k];
      return (...args: unknown[]) => {
        // Only labels are displayed. Asset keys and hit region IDs are locale-independent.
        if (k === "icons" || k === "itemIcon" || k === "region") return false;
        for (const a of k === "button" ? args.slice(1) : args)
          if (typeof a === "string" && READ.test(a) && !CODE.test(a)) said.push(a);
        return k === "wrap" ? Number(args[2]) + Number(args[4]) : false;
      };
    },
  });
  return { ui, said };
}

const MACHINES: MachineType[] = [
  "smelter",
  "generator",
  "storage",
  "assembler",
  "extractor",
  "splitter",
  "battery",
  "pump",
];

/** What each view of the terminal writes, in the language given. */
function views(locale: Locale): Record<string, string[]> {
  setLocale(locale);
  const draw = (page: { draw(c: HoloContext): void }, sel: Partial<Selection>, more: object = {}) => {
    const { ui, said } = recorder();
    const inventory = { ferrite_ore: 5, ferrite_ingot: 9, copper_ingot: 9, logs: 40, coal: 40, cable: 12, smelter: 1 };
    const base = {
      ui,
      sel: { ...FIRST_SELECTION, ...sel },
      inventory,
      queue: { jobs: [], elapsed: 0 },
      tech: freshTech(),
      time: 0,
    };
    page.draw({ ...base, ...more } as unknown as HoloContext);
    return said;
  };
  const out: Record<string, string[]> = {
    craft: draw(craftPage, { page: "craft" }),
    inventory: draw(inventoryPage, { page: "inventory", item: "smelter" }),
    tech: draw(techPage, { page: "tech" }),
    guide: draw(guidePage, { page: "guide" }),
    manual: draw(guidePage, { page: "guide", need: undefined }),
    water: draw(guidePage, { page: "guide", need: 1 }),
  };
  for (let need = 2; need < 8; need++) out[`topic${need}`] = draw(guidePage, { page: "guide", need });
  for (const type of MACHINES) {
    const m = blankMachine({ id: 7, type, x: 0, z: 0, rot: 0, hue: 0, node: null, recipe: null });
    out[type] = draw(
      machinePage,
      { page: "machine", machine: m.id },
      {
        machineById: (id: number) => (id === m.id ? m : undefined),
        networkOf: () => ({ members: [m], stats: networkStats([m]) }),
        cablesOf: () => [],
        beltsOf: () => [],
        pipesOf: () => [],
      },
    );
  }
  return out;
}

describe("the holographic terminal in both languages", () => {
  test("every view writes in the language of the moment: English with no Spanish, and back to the same Spanish", () => {
    const es = views("es");
    const en = views("en");
    for (const [view, texts] of Object.entries(en)) {
      expect([view, texts.length > 5]).toEqual([view, true]);
      expect([view, texts.filter((x) => spanishIn(x))]).toEqual([view, []]);
      // The same view, the same number of texts, and almost none shared between the languages.
      expect([view, texts.length]).toEqual([view, es[view]?.length ?? -1]);
      const shared = texts.filter((x, i) => x === es[view]?.[i] && /[a-z]{4}/.test(x));
      expect([view, shared.length < texts.length * 0.25]).toEqual([view, true]);
    }
    expect(views("es")).toEqual(es);
  });

  test("Spanish is what it was before the terminal spoke two languages", () => {
    const es = views("es");
    expect(es.craft).toContain("FABRICAR ×1");
    expect(es.smelter?.join("|")).toContain("FUNDIDORA");
    expect(views("en").craft).toContain("CRAFT ×1");
  });
});
