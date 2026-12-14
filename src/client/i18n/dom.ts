import { onLocale } from "../../shared/i18n/locale";
import { type MsgKey, t } from "../../shared/i18n/t";

/** Attributes a `data-t-…` can fill: `data-t-title="pause.copy"` writes `title` in the active language. */
const ATTRS = ["title", "placeholder", "aria-label", "alt"] as const;
const SELECTOR = ["[data-t]", ...ATTRS.map((a) => `[data-t-${a}]`)].join(",");

/** A text that takes no values, by a key written in the markup (checked against the dictionary by the tests). */
const say = (key: string) => t(key as MsgKey as never);

/**
 * Writes every marked element under `root` in the active language: `data-t="lobby.play"` is the element's whole
 * text (it must hold no child element), `data-t-title`, `data-t-placeholder`, `data-t-aria-label` and `data-t-alt`
 * its attributes. The page's markup carries no sentence of its own: only these keys.
 */
export function translateDom(root: ParentNode = document) {
  if (typeof root.querySelectorAll !== "function") return; // a stand-in page (tests) has nothing to translate
  for (const el of root.querySelectorAll<HTMLElement>(SELECTOR)) {
    const key = el.getAttribute("data-t");
    if (key) el.textContent = say(key);
    for (const attr of ATTRS) {
      const k = el.getAttribute(`data-t-${attr}`);
      if (k) el.setAttribute(attr, say(k));
    }
  }
}

/** Mark an element built in code, so it follows the language like the page's own: `mark(button, "pause.resume")`. */
export function mark<E extends HTMLElement>(el: E, key: MsgKey, attr?: (typeof ATTRS)[number]): E {
  el.setAttribute(attr ? `data-t-${attr}` : "data-t", key);
  if (attr) el.setAttribute(attr, say(key));
  else el.textContent = say(key);
  return el;
}

/** The page in the active language now, and again each time it changes. */
export function followLanguage(doc: Document = document) {
  translateDom(doc);
  return onLocale(() => translateDom(doc));
}
