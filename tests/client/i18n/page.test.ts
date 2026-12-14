import { afterEach, describe, expect, test } from "bun:test";
import { followLanguage, mark, translateDom } from "../../../src/client/i18n/dom";
import { setLocale } from "../../../src/shared/i18n/locale";
import { EN } from "../../../src/shared/i18n/messages/en";
import { ES } from "../../../src/shared/i18n/messages/es";
import { spanishIn } from "../../shared/i18n/spanish";

afterEach(() => setLocale("es"));

const html = await Bun.file("src/client/index.html").text();
const text = (dict: object, key: string) => {
  const [domain = "", name = ""] = key.split(".");
  return (dict as Record<string, Record<string, string>>)[domain]?.[name];
};

/** An element as the page's translation needs it: attributes and a text. */
class El {
  textContent = "";
  constructor(readonly attrs = new Map<string, string>()) {}
  getAttribute = (name: string) => this.attrs.get(name) ?? null;
  setAttribute = (name: string, value: string) => void this.attrs.set(name, value);
}
/** The marked elements of index.html, as a document that can only be asked for them. */
function page() {
  const els = [...html.matchAll(/<[a-z0-9]+\b[^>]*\bdata-t[^>]*>/g)].map(
    (m) => new El(new Map([...m[0].matchAll(/([\w-]+)="([^"]*)"/g)].map((a) => [a[1]!, a[2]!]))),
  );
  return { els, doc: { querySelectorAll: () => els } as unknown as Document };
}

describe("the page writes nothing of its own: every text is a key of the dictionaries", () => {
  const keys = [...html.matchAll(/\bdata-t(?:-[a-z-]+)?="([^"]+)"/g)].map((m) => m[1]!);

  test("every key in the markup has its text in both languages, and takes no values", () => {
    expect(keys.length).toBeGreaterThan(70);
    const broken = keys.filter((k) => !text(ES, k) || !text(EN, k) || /\{\w+/.test(text(ES, k) ?? ""));
    expect(broken).toEqual([]);
  });

  test("outside those keys the markup holds only the game's name, key caps and symbols", () => {
    const visible = html
      .replace(/<!--[\s\S]*?-->|<svg[\s\S]*?<\/svg>|<(script|style)[\s\S]*?<\/\1>/g, "")
      .replace(/<[^>]+>/g, "\n");
    const words = visible.split("\n").map((s) => s.trim());
    const KEYS = /^(Estrato|Shift|Ctrl|Tab|Enter|Esc|Alt|Supr|Del|R·I·G|J-4|[A-Z0-9]{1,4}|[\W\d_]*)$/;
    expect(words.filter((w) => w && !KEYS.test(w))).toEqual([]);
    const attrs = [...html.matchAll(/\s(title|placeholder|aria-label|alt)="([^"]*[a-z]{2}[^"]*)"/g)].map((m) => m[0]);
    expect(attrs).toEqual([]);
  });
});

describe("changing language rewrites the page at once", () => {
  test("texts and attributes of every marked element follow es → en → es, with no Spanish left in English", () => {
    const { els, doc } = page();
    const stop = followLanguage(doc);
    const read = () =>
      els.map((e) => [e.textContent, ...["title", "placeholder", "aria-label"].map((a) => e.attrs.get(a))]);
    const es = read();
    const play = els.find((e) => e.attrs.get("data-t") === "lobby.navPlay");
    expect(play?.textContent).toBe("Jugar");
    setLocale("en");
    const en = read();
    expect(play?.textContent).toBe("Play");
    expect(en.flat().filter((x) => x && spanishIn(x))).toEqual([]);
    expect(en.filter((row, i) => row.join() !== es[i]?.join()).length).toBeGreaterThan(els.length * 0.8);
    setLocale("es");
    expect(read()).toEqual(es);
    stop();
    setLocale("en");
    expect(play?.textContent).toBe("Jugar"); // no longer following
  });

  test("an element built in code and marked follows too; a document that cannot be searched is left alone", () => {
    const button = new El();
    const label = mark(button as unknown as HTMLElement, "pause.resume");
    mark(label, "aura.modeLabel", "aria-label");
    expect([button.textContent, button.attrs.get("aria-label")]).toEqual(["Volver al juego", "Modo de AURA"]);
    setLocale("en");
    translateDom({ querySelectorAll: () => [button] } as unknown as ParentNode);
    expect([button.textContent, button.attrs.get("aria-label")]).toEqual(["Back to game", "AURA mode"]);
    expect(() => translateDom({} as ParentNode)).not.toThrow();
  });
});

describe("one vocabulary across the interface", () => {
  const pairs = Object.entries(ES).flatMap(([domain, texts]) =>
    Object.entries(texts as Record<string, string>).map(([key, es]) => ({
      at: `${domain}.${key}`,
      es,
      en: text(EN, `${domain}.${key}`) ?? "",
    })),
  );
  /** A Spanish term and the one English word the interface uses for it. */
  const TERMS: Array<[RegExp, RegExp]> = [
    [/\bClic der\./, /Right click|R-click/],
    [/\bNexo\b/, /Nexus/],
    [/\b[Yy]acimiento/, /[Dd]eposit/],
    [/\b[Cc]intas?\b/, /[Bb]elt/],
    [/\b[Tt]uberías?\b/, /[Pp]ipe/],
    [/\bDesmontar\b/, /Dismantle/],
    [/\bCÓDICE\b/, /CODEX/],
    [/\bFABRICAR\b/, /CRAFT/],
    [/\bPLANOS\b/, /BLUEPRINTS/],
  ];
  test("a term is always said with the same English word", () => {
    const off = pairs.flatMap((p) =>
      TERMS.filter(([es, en]) => es.test(p.es) && !en.test(p.en)).map(() => `${p.at}: ${p.es} → ${p.en}`),
    );
    expect(off).toEqual([]);
  });
});
