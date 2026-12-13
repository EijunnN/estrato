import { type Settings, saveSettings } from "../app/settings";

const modes = { guided: "Expedición guiada", context: "Solo consejos", off: "Operador autónomo" };
const selects: HTMLSelectElement[] = [];
export function choose(settings: Settings, mode: Settings["auraMode"]) {
  settings.auraMode = mode;
  for (const s of selects) s.value = mode;
  saveSettings(settings);
  return modes[mode];
}
export function auraControls(settings: Settings) {
  for (const id of ["m-sandbox", "p-resume"]) {
    const anchor = document.getElementById(id)!;
    const row = document.createElement("label");
    row.className = "aura-mode";
    row.textContent = "◈ AURA";
    const select = document.createElement("select");
    for (const [key, value] of Object.entries(modes)) select.add(new Option(value, key));
    select.value = settings.auraMode;
    select.onchange = () => choose(settings, select.value as Settings["auraMode"]);
    row.append(select);
    selects.push(select);
    if (id === "p-resume") anchor.before(row);
    else anchor.parentElement!.after(row);
  }
}
export function cycle(s: Settings) {
  return choose(s, ({ guided: "context", context: "off", off: "guided" } as const)[s.auraMode]);
}
