import { isLocale, type Locale } from "../../shared/i18n/locale";

/** The language a request asks for with `?lang=es|en`; Spanish when it says nothing valid (the server's own). */
export function requestLang(req: Request): Locale {
  const lang = new URL(req.url).searchParams.get("lang");
  return isLocale(lang) ? lang : "es";
}
