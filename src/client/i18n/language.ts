import {
  detectLocale,
  getLocale,
  isLocale,
  LOCALE_NAMES,
  LOCALES,
  type Locale,
  onLocale,
  setLocale,
} from "../../shared/i18n/locale";
import { type Settings, saveSettings } from "../app/settings";
import { followLanguage } from "./dom";

/** Read in both languages: whoever lands on the wrong one still finds the way back. */
const LABEL = "Idioma · Language";

/** The player's own choice, else Spanish for a browser in Spanish and English for any other. */
export const preferredLocale = (settings: Pick<Settings, "lang">, browser: string | undefined): Locale =>
  isLocale(settings.lang) ? settings.lang : detectLocale(browser);

/**
 * Puts the game in the player's language before anything draws, keeps `<html lang>` in step with it and adds the
 * switch to the lobby (beside the title), to Ajustes and to the pause screen's settings.
 */
export function startLanguage(settings: Settings, doc: Document = document, browser = navigator.language) {
  const tag = (locale: Locale) => {
    doc.documentElement.lang = locale;
  };
  onLocale(tag);
  setLocale(preferredLocale(settings, browser));
  tag(getLocale());
  const brand = doc.querySelector(".brand");
  if (brand) brand.append(languageSwitch(settings, doc, "lang-switch"));
  for (const [host, at] of [
    ["#panel-settings header", "afterend"],
    ["#p-options .pause-fields", "afterend"],
  ] as const) {
    const field = doc.createElement("div");
    field.className = "field lang-field";
    const label = doc.createElement("span");
    label.className = "label";
    label.textContent = LABEL;
    field.append(label, languageSwitch(settings, doc));
    doc.querySelector(host)?.insertAdjacentElement(at, field);
  }
  followLanguage(doc); // the page's own markup carries keys only: fill it now and on every change
}

/** The choice is kept in this browser and takes effect at once: no reload, the room stays connected. */
export function chooseLanguage(settings: Settings, locale: Locale) {
  settings.lang = locale;
  saveSettings(settings);
  setLocale(locale);
}

/** Español | English, lit on the active one wherever it was changed from. */
function languageSwitch(settings: Settings, doc: Document, extra = ""): HTMLElement {
  const group = doc.createElement("div");
  group.className = `segmented lang ${extra}`.trim();
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", LABEL);
  const buttons = LOCALES.map((locale) => {
    const button = doc.createElement("button");
    button.type = "button";
    button.lang = locale;
    button.textContent = LOCALE_NAMES[locale];
    button.addEventListener("click", () => chooseLanguage(settings, locale));
    group.append(button);
    return [locale, button] as const;
  });
  const mark = () => {
    for (const [locale, button] of buttons) {
      button.classList.toggle("on", locale === getLocale());
      button.setAttribute("aria-pressed", String(locale === getLocale()));
    }
  };
  onLocale(mark);
  mark();
  return group;
}
