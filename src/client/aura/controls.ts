import { onLocale } from "../../shared/i18n/locale";
import { t } from "../../shared/i18n/t";
import { type Settings, saveSettings } from "../app/settings";
import { mark } from "../i18n/dom";

type Mode = Settings["auraMode"];
const MODES = ["guided", "context", "veteran", "off"] as const;
const rows: HTMLElement[] = [];

function show(mode: Mode) {
  for (const row of rows) {
    for (const b of row.querySelectorAll("button")) {
      const on = b.dataset.v === mode;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(on));
    }
    row.querySelector("p")!.textContent = t(`aura.${mode}About`);
  }
}
export function choose(settings: Settings, mode: Mode) {
  settings.auraMode = mode;
  show(mode);
  saveSettings(settings);
  return t(`aura.${mode}`);
}
export function auraControls(settings: Settings) {
  for (const id of ["m-sandbox", "p-options"]) {
    const anchor = document.getElementById(id)!;
    const row = document.createElement("div");
    row.className = "aura-mode";
    const title = document.createElement("span");
    mark(title, "aura.title");
    const tabs = document.createElement("div");
    tabs.className = "segmented";
    tabs.setAttribute("role", "group");
    mark(tabs, "aura.modeLabel", "aria-label");
    for (const mode of MODES) {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.v = mode;
      mark(mark(b, `aura.${mode}Short`), `aura.${mode}`, "title");
      b.onclick = () => choose(settings, mode);
      tabs.append(b);
    }
    row.append(title, tabs, document.createElement("p"));
    rows.push(row);
    if (id === "p-options") anchor.append(row);
    else anchor.parentElement!.after(row);
  }
  show(settings.auraMode);
  onLocale(() => show(settings.auraMode)); // the description under the switch follows the language
}
export function cycle(s: Settings) {
  return choose(s, ({ guided: "context", context: "veteran", veteran: "off", off: "guided" } as const)[s.auraMode]);
}
