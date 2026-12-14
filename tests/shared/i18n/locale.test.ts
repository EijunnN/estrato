import { afterEach, describe, expect, test } from "bun:test";
import { detectLocale, getLocale, isLocale, onLocale, setLocale, withLocale } from "../../../src/shared/i18n/locale";
import { fill, t } from "../../../src/shared/i18n/t";
import { BIOME_NAMES } from "../../../src/shared/world/biomes/biomeField";

afterEach(() => setLocale("es"));

describe("the language of a player who never chose", () => {
  test("is Spanish for a browser in Spanish, whatever the country or the case", () => {
    for (const browser of ["es", "es-ES", "es-MX", "es-419", "ES-ar", " es-PE "])
      expect(detectLocale(browser)).toBe("es");
  });

  test("is English for a browser in English or in any other language", () => {
    for (const browser of ["en", "en-US", "en-GB", "fr-FR", "de", "pt-BR", "ja", "eu-ES", ""])
      expect(detectLocale(browser)).toBe("en");
    expect(detectLocale(undefined)).toBe("en");
    expect(detectLocale(null)).toBe("en");
  });

  test("only the two languages of the game are accepted from stored settings", () => {
    expect(isLocale("es") && isLocale("en")).toBe(true);
    for (const junk of ["fr", "EN", "", null, undefined, 3, {}]) expect(isLocale(junk)).toBe(false);
  });
});

describe("switching language while the game runs", () => {
  test("texts are Spanish until someone chooses, and change at once", () => {
    expect(getLocale()).toBe("es");
    expect(BIOME_NAMES.toxic).toBe("Páramo tóxico");
    setLocale("en");
    expect(BIOME_NAMES.toxic).toBe("Toxic Wasteland");
    expect({ ...BIOME_NAMES }.meadow).toBe("Grassland");
    setLocale("es");
    expect(BIOME_NAMES.toxic).toBe("Páramo tóxico");
  });

  test("whoever listens is told once per real change, and can stop listening", () => {
    const heard: string[] = [];
    const stop = onLocale((l) => heard.push(l));
    setLocale("en");
    setLocale("en");
    setLocale("es");
    stop();
    setLocale("en");
    expect(heard).toEqual(["en", "es"]);
  });

  test("a server can write to one player in their language without changing its own", () => {
    const heard: string[] = [];
    const stop = onLocale((l) => heard.push(l));
    expect(withLocale("en", () => t("rules.alreadyLinked"))).toBe("Already connected");
    expect(() =>
      withLocale("en", () => {
        throw new Error("x");
      }),
    ).toThrow();
    stop();
    expect(getLocale()).toBe("es");
    expect(t("rules.alreadyLinked")).toBe("Ya están conectados");
    expect(heard).toEqual([]);
  });
});

describe("sentences with values", () => {
  test("values go in their slots and a word follows its count", () => {
    expect(fill("{a} de {b}", { a: 2, b: "tres" })).toBe("2 de tres");
    expect(fill("{n} {n|cable|cables}", { n: 1 })).toBe("1 cable");
    expect(fill("{n} {n|cable|cables}", { n: 4 })).toBe("4 cables");
    expect(fill("tubería{n||s}", { n: 1 })).toBe("tubería");
    expect(fill("tubería{n||s}", { n: 2 })).toBe("tuberías");
  });

  test("the same key reads in each language", () => {
    const vars = { name: "X", max: 2 };
    expect(t("rules.maxCables", vars)).toBe("X: ya tiene 2 cables (máx.)");
    setLocale("en");
    expect(t("rules.maxCables", vars)).toBe("X: already has 2 cables (max)");
  });
});
