import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { loadSettings, type Settings } from "../../../src/client/app/settings";
import { matches } from "../../../src/client/holo/codex/search";
import { chooseLanguage, preferredLocale, startLanguage } from "../../../src/client/i18n/language";
import { ITEMS } from "../../../src/shared/data/items";
import { getLocale, setLocale } from "../../../src/shared/i18n/locale";

/** Just enough of a page for the language switch: elements that keep their children, classes and listeners. */
class El {
  children: El[] = [];
  className = "";
  textContent = "";
  lang = "";
  type = "";
  attrs = new Map<string, string>();
  clicks: Array<() => void> = [];
  classList = {
    toggle: (name: string, on: boolean) => {
      const set = new Set(this.className.split(" ").filter(Boolean));
      if (on) set.add(name);
      else set.delete(name);
      this.className = [...set].join(" ");
    },
  };
  append(...kids: El[]) {
    this.children.push(...kids);
  }
  insertAdjacentElement(_at: string, el: El) {
    this.children.push(el);
  }
  setAttribute(name: string, value: string) {
    this.attrs.set(name, value);
  }
  addEventListener(_type: string, run: () => void) {
    this.clicks.push(run);
  }
  buttons(): El[] {
    return this.children.flatMap((c) => (c.type === "button" ? [c] : c.buttons()));
  }
}
function page() {
  const hosts = { ".brand": new El(), "#panel-settings header": new El(), "#p-options .pause-fields": new El() };
  const doc = {
    documentElement: new El(),
    createElement: () => new El(),
    querySelector: (sel: keyof typeof hosts) => hosts[sel] ?? null,
  };
  return { hosts, doc, asDocument: doc as unknown as Document };
}

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  } as Storage;
});
afterEach(() => setLocale("es"));

describe("the language the game starts in", () => {
  test("follows the browser until the player chooses, then the choice wins", () => {
    expect(preferredLocale({ lang: null }, "es-CL")).toBe("es");
    expect(preferredLocale({ lang: null }, "en-US")).toBe("en");
    expect(preferredLocale({ lang: null }, "de-DE")).toBe("en");
    expect(preferredLocale({ lang: "es" }, "en-US")).toBe("es");
    expect(preferredLocale({ lang: "en" }, "es-ES")).toBe("en");
  });

  test("a stored value that is no language of the game is ignored", () => {
    store.set("estrato.settings.v1", JSON.stringify({ lang: "klingon" }));
    expect(preferredLocale(loadSettings(), "es-ES")).toBe("es");
  });

  test("the page is tagged with it and the three switches light the active one", () => {
    const { doc, hosts, asDocument } = page();
    startLanguage(loadSettings(), asDocument, "en-GB");
    expect(getLocale()).toBe("en");
    expect(doc.documentElement.lang).toBe("en");
    for (const host of Object.values(hosts)) {
      const [es, en] = host.buttons();
      expect([es?.textContent, en?.textContent]).toEqual(["Español", "English"]);
      expect([es?.className, en?.className]).toEqual(["", "on"]);
    }
  });
});

describe("changing language from the lobby or from the settings of a running game", () => {
  let settings: Settings;
  beforeEach(() => {
    settings = loadSettings();
  });

  test("a click applies at once everywhere, with no reload, and is remembered", () => {
    const { doc, hosts, asDocument } = page();
    startLanguage(settings, asDocument, "es-ES");
    expect(ITEMS.smelter.name).toBe("Fundidora");
    hosts["#p-options .pause-fields"].buttons()[1]?.clicks[0]?.(); // English, from the pause screen
    expect(ITEMS.smelter.name).toBe("Smelter");
    expect(doc.documentElement.lang).toBe("en");
    expect(hosts[".brand"].buttons().map((b) => b.attrs.get("aria-pressed"))).toEqual(["false", "true"]);
    expect(loadSettings().lang).toBe("en");
    // Next visit: the choice beats a browser in Spanish.
    setLocale("es");
    startLanguage(loadSettings(), page().asDocument, "es-ES");
    expect(getLocale()).toBe("en");
  });

  test("the Codex search follows the language of the names", () => {
    chooseLanguage(settings, "es");
    expect(matches("fundidora")).toContain("smelter");
    expect(matches("smelter")).not.toContain("smelter");
    chooseLanguage(settings, "en");
    expect(matches("smelter")[0]).toBe("smelter");
    expect(matches("ferrite ingot")).toContain("ferrite_ingot");
    expect(matches("fundidora")).not.toContain("smelter");
    chooseLanguage(settings, "es");
    expect(matches("lingote de ferrita")).toContain("ferrite_ingot");
  });
});
