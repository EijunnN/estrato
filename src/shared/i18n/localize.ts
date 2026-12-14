import { getLocale, type Translation } from "./locale";

/**
 * Game tables (items, machines, technologies, phases…) keep their Spanish text where they are defined; `localize`
 * lays the other languages over them, by id. After it, `ITEMS.coal.name` reads in the active language, so nothing
 * that shows a table has to know about languages, and ids stay the only thing saved or sent.
 */
export interface LocalizedText {
  /** The table (`items`, `techs`…), the entry's id and the field. */
  domain: string;
  key: string;
  field: string;
  es: string;
  text: Partial<Record<Translation, string>>;
}

/** Every text under `localize`, and translations that match no entry: what the parity tests read. */
export const LOCALIZED: LocalizedText[] = [];
export const ORPHANS: string[] = [];

function bind(target: object, field: string, entry: LocalizedText) {
  LOCALIZED.push(entry);
  Object.defineProperty(target, field, {
    enumerable: true,
    configurable: true,
    get: () => {
      const locale = getLocale();
      return locale === "es" ? entry.es : (entry.text[locale] ?? entry.es);
    },
  });
}

const read = (from: object | undefined, field: string): unknown =>
  from ? (from as Record<string, unknown>)[field] : undefined;

/** Lays `texts` over the `fields` of every entry of `table` (the same objects, so every reference sees it). */
export function localize<K extends string, T extends object, F extends keyof T & string>(
  domain: string,
  table: Record<K, T>,
  texts: Record<Translation, Record<K, Pick<T, F>>>,
  fields: readonly F[],
): Record<K, T> {
  const langs = Object.keys(texts) as Translation[];
  for (const key of Object.keys(table) as K[]) {
    for (const field of fields) {
      const es = read(table[key], field);
      const text: LocalizedText["text"] = {};
      for (const lang of langs) {
        const value = read(texts[lang][key], field);
        if (typeof value === "string" && typeof es === "string") text[lang] = value;
        else if (value !== undefined) ORPHANS.push(`${lang}:${domain}.${key}.${field}`);
      }
      if (typeof es === "string") bind(table[key], field, { domain, key, field, es, text });
    }
  }
  for (const lang of langs)
    for (const key of Object.keys(texts[lang]))
      if (!Object.hasOwn(table, key)) ORPHANS.push(`${lang}:${domain}.${key}`);
  return table;
}

/** The same for a table whose values are the texts themselves (`{ recon: "Reconocimiento registrado…" }`). */
export function localizeText<K extends string | number>(
  domain: string,
  table: Record<K, string>,
  texts: Record<Translation, Record<K, string>>,
): Record<K, string> {
  const langs = Object.keys(texts) as Translation[];
  for (const key of Object.keys(table)) {
    const text: LocalizedText["text"] = {};
    for (const lang of langs) {
      const value = read(texts[lang], key);
      if (typeof value === "string") text[lang] = value;
    }
    bind(table, key, { domain, key, field: "", es: String(read(table, key)), text });
  }
  for (const lang of langs)
    for (const key of Object.keys(texts[lang]))
      if (!Object.hasOwn(table, key)) ORPHANS.push(`${lang}:${domain}.${key}`);
  return table;
}
