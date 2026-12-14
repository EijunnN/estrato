import { afterEach, beforeAll, describe, expect, test } from "bun:test";
import { Glob } from "bun";
import { setLocale } from "../../../src/shared/i18n/locale";
import { LOCALIZED } from "../../../src/shared/i18n/localize";
import { EN } from "../../../src/shared/i18n/messages/en";
import { ES } from "../../../src/shared/i18n/messages/es";
import { loadShared, spanishIn } from "./spanish";

beforeAll(loadShared);
afterEach(() => setLocale("es"));

/** Proper names and words both languages write alike: the only texts English may share with Spanish. */
const SAME = new Set(
  `Extractor Cable Circuit Splitter Merger Assembler Roboport Superconductor Osmium Helium-3 Smelter Refinery
  Manufacturer Foundation Tundra Gas Hover Rover Radar Jetpack Reactor Manufact. Sensor Cables Local Auto Idea Tech
  Base Error Color Drones Solar Online Sandbox Chat Normal Total`.split(/\s+/),
);
SAME.add("Hover Explorer").add("Rover 4×4").add("Belt Mk2");

const plain = (text: string) => text.replace(/\{[^}]*\}/g, " ");
const english = () => [
  ...LOCALIZED.map((l) => ({ at: `${l.domain}.${l.key}.${l.field}`, es: l.es, en: l.text.en ?? "" })),
  ...Object.entries(EN).flatMap(([domain, texts]) =>
    Object.entries(texts as Record<string, string>).map(([key, en]) => ({
      at: `${domain}.${key}`,
      es: (ES as Record<string, Record<string, string>>)[domain]?.[key] ?? "",
      en,
    })),
  ),
];

describe("English is English", () => {
  test("no Spanish letter or everyday Spanish word is left in an English text", () => {
    const found = english().flatMap((x) => {
      const word = spanishIn(x.en);
      return word ? [`${x.at}: "${word}" in "${x.en}"`] : [];
    });
    expect(found).toEqual([]);
  });

  test("no text was copied over untranslated", () => {
    const copied = english().filter(
      (x) =>
        x.en === x.es &&
        /[a-z]{3}/i.test(plain(x.es)) &&
        !SAME.has(x.en) &&
        // Codes, units and words both languages share, around the values a sentence takes.
        !(plain(x.en).match(/[A-Za-z]{3,}/g) ?? []).every(
          (w) => w === w.toUpperCase() || SAME.has(w) || SAME.has(w[0]!.toUpperCase() + w.slice(1)),
        ),
    );
    expect(copied.map((x) => `${x.at}: ${x.en}`)).toEqual([]);
  });

  test("the detector knows Spanish when it sees it, and lets English and proper names through", () => {
    for (const es of ["Sin energía", "Elige otra máquina", "Salida llena", "Une Bomba y Turbina", "Ya tiene cable"])
      expect(spanishIn(es)).not.toBeNull();
    for (const en of ["Estrato · AURA · Aurora · Umbra", "Press O next to a Power Pole", "No power", "Output full"])
      expect(spanishIn(en)).toBeNull();
  });
});

describe("Spanish stays in its place", () => {
  /** A text of a table, as its source may write it: literally, or as a template with values still to fill. */
  const known = () => new Set(LOCALIZED.map((l) => l.es));
  /** What is stored, not read: the save-file format id and the name a report is filed under when none came. */
  const STORED = new Set(["estrato-sala", "Anónimo"]);
  const SHADER = /#include|gl_\w+|\b(vec[234]|uniform|varying|float|void main)\b|\bsin\(/;
  const LITERAL = /"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g;

  test("outside the dictionaries, shared and server code write Spanish only in tables that have their English", async () => {
    const texts = known();
    const all = [...texts];
    const loose: string[] = [];
    for await (const path of new Glob("src/{shared,server,client}/**/*.ts").scan(".")) {
      const unix = path.replaceAll("\\", "/");
      if (unix.includes("/i18n/")) continue;
      const code = (await Bun.file(path).text()).replace(
        /\/\*[\s\S]*?\*\/|^\s*\/\/.*$|^import [^;]*;$|"es"|"en"/gm,
        "",
      );
      for (const m of code.matchAll(LITERAL)) {
        const text = (m[1] ?? m[2] ?? "").replaceAll('\\"', '"');
        if (text.length < 3 || SHADER.test(text) || /^[\w:${}#]+$/.test(text)) continue; // a code, GLSL, an id
        if (!spanishIn(text.replace(/\$\{[^}]*\}/g, " ")) || texts.has(text) || STORED.has(text)) continue;
        // A template: every piece between its values must sit, in order, in one text of a table.
        const pieces = text.split(/\$\{[^}]*\}/).filter(Boolean);
        const fits = (es: string) => pieces.reduce((from, p) => (from < 0 ? -1 : es.indexOf(p, from)), 0) >= 0;
        if (m[2] !== undefined && pieces.length && all.some(fits)) continue;
        loose.push(`${unix}: ${text}`);
      }
    }
    expect(loose).toEqual([]);
  });
});
