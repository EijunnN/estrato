import { afterEach, describe, expect, test } from "bun:test";
import { ALL_PHASES } from "../../../src/shared/campaign/phases";
import { codexOf } from "../../../src/shared/codex/itemCodex";
import { machineRole } from "../../../src/shared/codex/machineRoles";
import { sourcesOf } from "../../../src/shared/codex/sources";
import { ITEMS, type ItemId } from "../../../src/shared/data/items";
import { MACHINES, type MachineType } from "../../../src/shared/data/machines";
import { itemSource } from "../../../src/shared/data/production/itemSource";
import { TECH_BY_ID } from "../../../src/shared/data/tech";
import { type Locale, setLocale } from "../../../src/shared/i18n/locale";
import { checkWire } from "../../../src/shared/rules/wiring";
import { spanishIn } from "./spanish";

afterEach(() => setLocale("es"));

const ids = Object.keys(ITEMS) as ItemId[];
/** Everything the Codex writes about an item, as one text. */
function entry(item: ItemId) {
  const c = codexOf(item);
  const uses = c.uses.flatMap((u) => [u.label, u.detail]);
  return [ITEMS[item].name, c.summary, c.chain, ...c.sources.map((s) => s.title), ...uses, itemSource(item)].join(
    " | ",
  );
}
const inLocale = <T>(locale: Locale, read: () => T) => {
  setLocale(locale);
  return read();
};

describe("the Codex, sources and rules answer in the active language", () => {
  test("every item has a full entry in both, built from the same ids", () => {
    for (const item of ids) {
      const es = inLocale("es", () => codexOf(item));
      const en = inLocale("en", () => codexOf(item));
      expect(en.item).toBe(es.item);
      expect(en.sources.length).toBe(es.sources.length);
      expect(en.uses.map((u) => u.kind)).toEqual(es.uses.map((u) => u.kind));
      expect(en.summary.length).toBeGreaterThan(0);
    }
  });

  test("in English no entry carries Spanish, and going back to Spanish restores every entry", () => {
    const before = ids.map(entry);
    setLocale("en");
    const english = ids.map(entry);
    expect(english.flatMap((text) => (spanishIn(text) ? [`${spanishIn(text)}: ${text}`] : []))).toEqual([]);
    expect(english.filter((text, i) => text === before[i])).toEqual([]);
    setLocale("es");
    expect(ids.map(entry)).toEqual(before);
  });

  test("where an item comes from names machines and places in the language read", () => {
    expect(itemSource("ferrite_ingot")).toContain("Fundidora");
    expect(sourcesOf("branches").map((s) => s.title)).toContain("Recoge ramas del suelo con E");
    setLocale("en");
    expect(itemSource("ferrite_ingot")).toContain("Smelter");
    expect(sourcesOf("branches").map((s) => s.title)).toContain("Pick up branches from the ground with E");
    expect(codexOf("ferrite_ingot").chain).toBe("Ferrite → Smelter → Ferrite Ingot");
  });

  test("machines, technologies and phases read by id in either language", () => {
    const smelter: MachineType = "smelter";
    expect([MACHINES[smelter].name, TECH_BY_ID.steam.name, ALL_PHASES[0]?.name]).toEqual([
      "Fundidora",
      "Energía a Vapor",
      "Infraestructura Inicial",
    ]);
    setLocale("en");
    expect([MACHINES[smelter].name, TECH_BY_ID.steam.name, ALL_PHASES[0]?.name]).toEqual([
      "Smelter",
      "Steam Power",
      "Initial Infrastructure",
    ]);
    expect(machineRole(smelter)).toBe("Smelts ores into ferrite, copper or titanium ingots");
    expect(ALL_PHASES.flatMap((p) => p.objectives).filter((o) => spanishIn(`${o.name} ${o.hint}`))).toEqual([]);
  });

  test("a rule refuses in the language of whoever reads it, with the machine named in it", () => {
    const end = (id: number) => ({ id, type: "storage" as const, x: id, y: 0, z: 0 });
    expect(checkWire(end(1), end(2), [], {})).toMatchObject({ reason: "Almacén: no usa energía" });
    setLocale("en");
    expect(checkWire(end(1), end(2), [], {})).toMatchObject({ reason: "Storage: needs no power" });
  });
});
