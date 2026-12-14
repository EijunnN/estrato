import { type Settings, saveSettings } from "../app/settings";

type Mode = Settings["auraMode"];
const modes = { guided: "Expedición guiada", context: "Solo consejos", off: "Operador autónomo" };
const short: Record<Mode, string> = { guided: "Guiada", context: "Consejos", off: "Autónomo" };
const about: Record<Mode, string> = {
  guided: "AURA te acompaña paso a paso hasta tu primera línea automática.",
  context: "Sin misión guiada: solo consejos según lo que hagas.",
  off: "AURA desactivada: sin guía ni consejos.",
};
const rows: HTMLElement[] = [];

function show(mode: Mode) {
  for (const row of rows) {
    for (const b of row.querySelectorAll("button")) {
      const on = b.dataset.v === mode;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(on));
    }
    row.querySelector("p")!.textContent = about[mode];
  }
}
export function choose(settings: Settings, mode: Mode) {
  settings.auraMode = mode;
  show(mode);
  saveSettings(settings);
  return modes[mode];
}
export function auraControls(settings: Settings) {
  for (const id of ["m-sandbox", "p-options"]) {
    const anchor = document.getElementById(id)!;
    const row = document.createElement("div");
    row.className = "aura-mode";
    const title = document.createElement("span");
    title.textContent = "◈ AURA · Asistencia del traje";
    const tabs = document.createElement("div");
    tabs.className = "segmented";
    tabs.setAttribute("role", "group");
    tabs.setAttribute("aria-label", "Modo de AURA");
    for (const mode of Object.keys(modes) as Mode[]) {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.v = mode;
      b.textContent = short[mode];
      b.title = modes[mode];
      b.onclick = () => choose(settings, mode);
      tabs.append(b);
    }
    row.append(title, tabs, document.createElement("p"));
    rows.push(row);
    if (id === "p-options") anchor.append(row);
    else anchor.parentElement!.after(row);
  }
  show(settings.auraMode);
}
export function cycle(s: Settings) {
  return choose(s, ({ guided: "context", context: "off", off: "guided" } as const)[s.auraMode]);
}
