import { beforeAll, describe, expect, test } from "bun:test";
import { ALL_PHASES } from "../../../src/shared/campaign/phases";
import { ALTS } from "../../../src/shared/capsules/alts";
import { ITEMS } from "../../../src/shared/data/items";
import { MACHINES } from "../../../src/shared/data/machines";
import { STRUCTURES } from "../../../src/shared/data/structures";
import { TECHS } from "../../../src/shared/data/tech";
import { LOCALIZED, ORPHANS } from "../../../src/shared/i18n/localize";
import { EN } from "../../../src/shared/i18n/messages/en";
import { ES } from "../../../src/shared/i18n/messages/es";
import { BIOMES } from "../../../src/shared/world/biomes/biomeField";
import { loadShared, slots } from "./spanish";

beforeAll(loadShared);

const domains = <T extends object>(d: T) => Object.entries(d) as [string, Record<string, string>][];
const has = (domain: string, key: string | number, field: string) =>
  LOCALIZED.some((l) => l.domain === domain && l.key === String(key) && l.field === field && l.es !== "");

describe("Spanish and English say the same things", () => {
  test("every sentence has both languages, and no key is left over in either", () => {
    expect(Object.keys(EN).sort()).toEqual(Object.keys(ES).sort());
    for (const [domain, es] of domains(ES)) {
      const en = (EN as Record<string, Record<string, string>>)[domain] ?? {};
      expect([domain, Object.keys(en).sort()]).toEqual([domain, Object.keys(es).sort()]);
    }
  });

  test("a sentence takes the same values in both languages", () => {
    const uneven: string[] = [];
    for (const [domain, es] of domains(ES))
      for (const [key, text] of Object.entries(es)) {
        const en = (EN as Record<string, Record<string, string>>)[domain]?.[key] ?? "";
        if (slots(text).join() !== slots(en).join()) uneven.push(`${domain}.${key}`);
      }
    expect(uneven).toEqual([]);
  });

  test("every text of every table has its English, and no English is left without its entry", () => {
    expect(LOCALIZED.length).toBeGreaterThan(700);
    expect(LOCALIZED.filter((l) => !l.text.en?.trim()).map((l) => `${l.domain}.${l.key}.${l.field}`)).toEqual([]);
    expect(ORPHANS).toEqual([]);
  });
});

describe("nothing of the catalog was left outside the translation", () => {
  const missing = (domain: string, keys: Iterable<string | number>, fields: string[]) =>
    [...keys].flatMap((k) => fields.filter((f) => !has(domain, k, f)).map((f) => `${domain}.${k}.${f}`));

  test("items: name, short label and description", () => {
    expect(missing("items", Object.keys(ITEMS), ["name", "short", "description"])).toEqual([]);
  });
  test("machines and structures", () => {
    expect(missing("machines", Object.keys(MACHINES), ["name"])).toEqual([]);
    expect(missing("structures", Object.keys(STRUCTURES), ["name"])).toEqual([]);
  });
  test("technologies, and what a milestone opens", () => {
    expect(
      missing(
        "techs",
        TECHS.map((t) => t.id),
        ["name", "description"],
      ),
    ).toEqual([]);
    expect(
      missing(
        "techs",
        TECHS.filter((t) => t.milestone).map((t) => t.id),
        ["milestone"],
      ),
    ).toEqual([]);
  });
  test("named recipes, alternates included, and the categories of the craft menu", () => {
    const named = LOCALIZED.filter((l) => l.domain.startsWith("recipes.") && l.field === "name");
    expect(named.length).toBeGreaterThan(15);
    const alts = ALTS.map((a) => a.id);
    expect(alts.filter((id) => !named.some((l) => l.key === id))).toEqual([]);
    expect(LOCALIZED.filter((l) => l.domain === "categories").length).toBe(7);
  });
  test("every phase of the campaign and its expansions, with objectives and hints", () => {
    expect(ALL_PHASES.length).toBe(9);
    expect(
      missing(
        "phases",
        ALL_PHASES.map((p) => p.n),
        ["name"],
      ),
    ).toEqual([]);
    const goals = ALL_PHASES.flatMap((p) => p.objectives.map((o) => o.id));
    expect(missing("objectives", goals, ["name", "hint"])).toEqual([]);
  });
  test("biomes", () => {
    expect(missing("biomes", BIOMES, [""])).toEqual([]);
  });
});
