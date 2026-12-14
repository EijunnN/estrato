import { afterEach, expect, test } from "bun:test";
import type { HoloContext } from "../../../src/client/holo/pages/context";
import { FIRST_SELECTION } from "../../../src/client/holo/pages/index";
import { machinePage } from "../../../src/client/holo/pages/machinePage";
import { copyConfig, pasteConfig } from "../../../src/client/quick/machineConfig";
import type { BuildMsg } from "../../../src/server/machines/BuildSystem";
import type { ServerPlayer } from "../../../src/server/state/players";
import { SMELTING } from "../../../src/shared/data/production/smelting";
import { freshTech } from "../../../src/shared/data/tech";
import { type Locale, setLocale } from "../../../src/shared/i18n/locale";
import type { MachineState, ServerMsg } from "../../../src/shared/net/protocol";
import { networkStats } from "../../../src/shared/rules/network";
import { spanishIn } from "../../shared/i18n/spanish";
import { buildRig } from "../../support/buildRig";

afterEach(() => setLocale("es"));

/** The smelter's page as the player sees it: every text it writes and every button, drawn from the server's state. */
function page(m: MachineState, p: ServerPlayer) {
  const texts: string[] = [];
  const buttons = new Map<string, { label: string; enabled: boolean }>();
  const ctx = new Proxy({}, { get: () => () => ({ width: 0 }), set: () => true });
  const ui = new Proxy({ hover: null, ctx } as Record<string, unknown>, {
    get(target, k: string) {
      if (k in target) return target[k];
      return (...a: unknown[]) => {
        if (k === "button") buttons.set(String(a[0]), { label: String(a[1]), enabled: a[6] !== false });
        for (const x of a.slice(k === "button" ? 1 : 0)) if (typeof x === "string") texts.push(x);
        return k === "wrap" ? Number(a[2]) + Number(a[4]) : false;
      };
    },
  });
  const c = {
    ui,
    sel: { ...FIRST_SELECTION, page: "machine", machine: m.id },
    inventory: p.inventory,
    tech: freshTech(),
    time: 0,
    machineById: (id: number) => (id === m.id ? m : undefined),
    networkOf: () => ({ members: [m], stats: networkStats([m]) }),
    cablesOf: () => [],
    beltsOf: () => [],
    pipesOf: () => [],
  } as unknown as HoloContext;
  machinePage.draw(c);
  return { texts, buttons, click: (id: string) => machinePage.click(id, c) };
}

/** A smelter next to the player, and a click that goes all the way: the page's button, its message, the server. */
function rig(inventory: ServerPlayer["inventory"]) {
  const { build, p, sent } = buildRig(inventory);
  const m = build.machines.add("smelter", 3, 0, 0, 30, null);
  const press = (id: string) => {
    const view = page(m, p);
    expect([id, view.buttons.get(id)?.enabled]).toEqual([id, true]);
    const msg = view.click(id);
    expect(msg).not.toBeNull();
    build.handle(p, msg as BuildMsg);
  };
  const refusals = () => sent.filter((s): s is Extract<ServerMsg, { t: "built" }> => s.t === "built" && !s.ok);
  return { build, p, m, press, refusals };
}

const NAMES: Record<Locale, string[]> = {
  es: ["LING. FERRITA", "LING. COBRE", "LING. TITANIO", "ESCORIA → FERRITA"],
  en: ["FERRITE ING.", "COPPER ING.", "TITANIUM ING.", "SLAG → FERRITE"],
};

for (const locale of ["es", "en"] as const)
  test(`the smelter offers its four recipes and follows the one picked (${locale})`, () => {
    setLocale(locale);
    const { p, m, press } = rig({ ferrite_ore: 5, copper_ore: 12, titanium_ore: 3, slag: 8 });
    const first = page(m, p);
    // The recipe in use is lit (not a button); the other three can be picked.
    expect(SMELTING.map((r) => r.id).filter((id) => first.buttons.has(`op:recipe:${id}`)).length).toBe(3);
    for (const name of NAMES[locale]) expect(first.texts.some((x) => x.includes(name))).toBe(true);
    if (locale === "en") expect(first.texts.filter((x) => /[a-z]{3}/i.test(x) && spanishIn(x))).toEqual([]);
    expect(first.buttons.has("op:load:ferrite_ore")).toBe(true);

    for (const r of SMELTING.slice(1)) {
      press(`op:recipe:${r.id}`);
      expect(m.recipe).toBe(r.id);
      const view = page(m, p);
      // Input bar, load button and recipe row all name the ore picked, at once.
      expect(view.buttons.has(`op:recipe:${r.id}`)).toBe(false);
      expect([...view.buttons.keys()].filter((id) => id.startsWith("op:load:"))).toEqual([`op:load:${r.input}`]);
      const have = p.inventory[r.input] ?? 0;
      expect(view.buttons.get(`op:load:${r.input}`)?.label).toContain(`(${have})`);
      press(`op:load:${r.input}`);
      expect(m.input).toEqual({ [r.input]: have });
      expect(p.inventory[r.input] ?? 0).toBe(0);
      expect(page(m, p).texts.some((x) => x.includes(`${have} / `))).toBe(true);
    }
  });

test("changing recipe hands the other ore back, so the smelter is never stuck; what it made stays", () => {
  const { p, m, press, refusals } = rig({ ferrite_ore: 20, copper_ore: 7 });
  press("op:load:ferrite_ore");
  m.output.ferrite_ingot = 4;
  m.progress = 0.5;
  expect(m.input).toEqual({ ferrite_ore: 20 });
  press("op:recipe:copper_ingot");
  expect(m.recipe).toBe("copper_ingot");
  expect(m.input).toEqual({});
  expect(m.progress).toBe(0);
  expect(p.inventory.ferrite_ore).toBe(20);
  expect(m.output).toEqual({ ferrite_ingot: 4 });
  press("op:load:copper_ore");
  expect(m.input).toEqual({ copper_ore: 7 });
  expect(refusals()).toEqual([]);
});

test("with no room for the ore left inside, the change is refused and says why, in the player's language", () => {
  for (const [locale, word] of [
    ["es", "Sin hueco"],
    ["en", "No room"],
  ] as const) {
    setLocale(locale);
    const { p, m, press, refusals } = rig({ ferrite_ore: 30 });
    press("op:load:ferrite_ore");
    p.inventory.ferrite_ore = 990; // 30 more would pass the 999 an inventory holds
    press("op:recipe:copper_ingot");
    expect(m.recipe).toBe("ferrite_ingot");
    expect(m.input).toEqual({ ferrite_ore: 30 });
    expect(p.inventory.ferrite_ore).toBe(990);
    expect(refusals().map((r) => r.reason)).toEqual([expect.stringContaining(word)]);
  }
});

test("copy and paste carry the recipe picked from one smelter to another, ore inside or not", () => {
  const { build, p, m, press } = rig({ ferrite_ore: 9, titanium_ore: 4 });
  press("op:recipe:titanium_ingot");
  const other = build.machines.add("smelter", -3, 0, 0, 30, null);
  p.state.x = 0;
  other.recipe = "ferrite_ingot";
  other.input.ferrite_ore = 6;
  const cfg = copyConfig(m);
  expect(cfg).toEqual({ type: "smelter", recipe: "titanium_ingot" });
  const msgs = pasteConfig(typeof cfg === "string" ? null : cfg, other);
  expect(Array.isArray(msgs)).toBe(true);
  for (const msg of msgs as BuildMsg[]) build.handle(p, msg);
  expect(other.recipe).toBe("titanium_ingot");
  expect(other.input).toEqual({});
  expect(p.inventory.ferrite_ore).toBe(15);
  // Pasting the same again changes nothing and loses nothing.
  for (const msg of msgs as BuildMsg[]) build.handle(p, msg);
  expect(other.recipe).toBe("titanium_ingot");
});
