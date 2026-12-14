import { getLocale, type Locale } from "./locale";
import { EN } from "./messages/en";
import { ES } from "./messages/es";

/**
 * Sentences the rules write (why a belt can't go there, what a machine waits for, the next step). Each has a key
 * `domain.name` and one text per language in messages/<locale>/<domain>.ts, with `{name}` for a value and
 * `{n|one|many}` for a word that follows a count: `t("rules.maxCables", { name, max })`.
 */
export type Dictionary = typeof ES;
/** A translation of the dictionary: the same keys, its own texts. */
export type Messages<T> = { readonly [K in keyof T]: string };
export type Translated = { readonly [D in keyof Dictionary]: Messages<Dictionary[D]> };

export type MsgKey = { [D in keyof Dictionary]: `${D}.${keyof Dictionary[D] & string}` }[keyof Dictionary];
type TextOf<K> = K extends `${infer D extends keyof Dictionary}.${infer N}`
  ? N extends keyof Dictionary[D]
    ? Dictionary[D][N]
    : never
  : never;
/** The names between braces in a text: what the caller must give. */
type Vars<S> = S extends `${string}{${infer V}}${infer Rest}`
  ? (V extends `${infer Name}|${string}` ? Name : V) | Vars<Rest>
  : never;
export type MsgArgs<K> = [Vars<TextOf<K>>] extends [never] ? [] : [vars: Record<Vars<TextOf<K>>, string | number>];

const DICTS: Record<Locale, Record<string, Record<string, string>>> = { es: ES, en: EN };
const SLOT = /\{(\w+)(?:\|([^|}]*)\|([^}]*))?\}/g;

/** `{name}` → its value; `{n|one|many}` → `one` when n is 1, else `many`. */
export function fill(text: string, vars: Record<string, string | number> = {}) {
  return text.replace(SLOT, (_, name: string, one?: string, many?: string) =>
    one === undefined ? String(vars[name] ?? "") : Number(vars[name]) === 1 ? one : (many ?? ""),
  );
}

/** The text of `key` in the active language, with its values in place. */
export function t<K extends MsgKey>(key: K, ...args: MsgArgs<K>): string {
  const dot = key.indexOf(".");
  const [domain, name] = [key.slice(0, dot), key.slice(dot + 1)];
  const text = DICTS[getLocale()][domain]?.[name] ?? DICTS.es[domain]?.[name] ?? key;
  return fill(text, args[0]);
}
