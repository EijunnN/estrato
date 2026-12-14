/**
 * The language texts resolve in. One per process: the client sets it from the player's choice (client/i18n), a server
 * stays in Spanish and wraps what it says to one player in `withLocale`. Ids, saves and the protocol never depend on it.
 */
export const LOCALES = ["es", "en"] as const;
export type Locale = (typeof LOCALES)[number];
/** A locale other than Spanish, the language the game's tables are written in. */
export type Translation = Exclude<Locale, "es">;
/** Each language as its own speakers call it (never translated). */
export const LOCALE_NAMES: Record<Locale, string> = { es: "Español", en: "English" };

let active: Locale = "es";
const listeners = new Set<(locale: Locale) => void>();

export const getLocale = (): Locale => active;
/** Safe for stored settings and anything else untrusted. */
export const isLocale = (v: unknown): v is Locale => LOCALES.some((l) => l === v);

/** Switches the language at once: every text read after this is in `locale`, and whoever cached one is told. */
export function setLocale(locale: Locale) {
  if (locale === active) return;
  active = locale;
  for (const tell of [...listeners]) tell(locale);
}

/** Calls `tell` on every change of language (to drop cached text, redraw a view); returns how to stop. */
export function onLocale(tell: (locale: Locale) => void) {
  listeners.add(tell);
  return () => void listeners.delete(tell);
}

/** A player who never chose: Spanish for a browser in Spanish (`es`, `es-MX`…), English for any other. */
export const detectLocale = (browser: string | undefined | null): Locale =>
  browser?.trim().toLowerCase().startsWith("es") ? "es" : "en";

/** Runs `run` with texts in `locale` and puts the language back (a server writing to one player); tells no listener. */
export function withLocale<T>(locale: Locale, run: () => T): T {
  const before = active;
  active = locale;
  try {
    return run();
  } finally {
    active = before;
  }
}
