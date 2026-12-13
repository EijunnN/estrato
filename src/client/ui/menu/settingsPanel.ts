import { getOperatorToken, setOperatorToken } from "../../app/identity";
import { type Settings, saveSettings } from "../../app/settings";
import type { QualityLevel } from "../../render/Quality";
import { byId } from "../dom";

type RangeKey = "sensitivity" | "fov" | "volume" | "musicVolume" | "effectsVolume" | "ambientVolume" | "auraVolume";
const LEVELS: readonly QualityLevel[] = ["low", "medium", "high"];
const isLevel = (v: string | undefined): v is QualityLevel => LEVELS.some((l) => l === v);

export const FORMAT = {
  sensitivity: (v: number) => `${v.toFixed(2)}×`,
  volume: (v: number) => `${Math.round(v * 100)}%`,
};

/**
 * A slider bound to one setting: shows its value, saves it and applies it as it moves; returns a function that
 * reloads it from the settings (another slider for the same setting may have moved it).
 */
export function bindRange(
  id: string,
  key: RangeKey,
  fmt: (v: number) => string,
  settings: Settings,
  apply: (s: Settings) => void,
) {
  const el = byId(id, HTMLInputElement);
  const out = byId(`${id}-v`);
  const paint = () => {
    const p = ((Number(el.value) - Number(el.min)) / (Number(el.max) - Number(el.min))) * 100;
    el.style.setProperty("--p", `${p}%`);
    out.textContent = fmt(Number(el.value));
  };
  const load = () => {
    el.value = String(settings[key]);
    paint();
  };
  load();
  el.addEventListener("input", () => {
    settings[key] = Number(el.value);
    paint();
    saveSettings(settings);
    apply(settings);
  });
  return load;
}

/** "Ajustes" panel: quality (applies on reload), sensitivity, FOV, volume, invert Y. */
export function bindSettingsPanel(settings: Settings, activeLevel: QualityLevel, apply: (s: Settings) => void) {
  const seg = byId("s-quality");
  const hint = byId("s-quality-hint");
  const mark = (v: QualityLevel) => {
    for (const b of seg.querySelectorAll<HTMLButtonElement>("button")) b.classList.toggle("on", b.dataset.v === v);
  };
  mark(activeLevel);
  seg.addEventListener("click", (e) => {
    const v = e.target instanceof HTMLElement ? e.target.dataset.v : undefined;
    if (!isLevel(v)) return;
    settings.quality = v;
    saveSettings(settings);
    mark(v);
    hint.textContent = v === activeLevel ? "Se aplica al volver a cargar." : "Recarga la página para aplicarla.";
  });

  const ao = document.createElement("div");
  ao.className = "field";
  ao.innerHTML =
    '<span class="label">Oclusión ambiental (SSAO)</span><div class="segmented" role="group" aria-label="Oclusión ambiental"></div>';
  hint.parentElement?.after(ao);
  for (const [label, value] of [
    ["Auto", null],
    ["Activada", true],
    ["Desactivada", false],
  ] as const) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.classList.toggle("on", settings.ao === value);
    button.setAttribute("aria-pressed", String(settings.ao === value));
    button.onclick = () => {
      settings.ao = value;
      for (const b of ao.querySelectorAll("button")) {
        b.classList.toggle("on", b === button);
        b.setAttribute("aria-pressed", String(b === button));
      }
      saveSettings(settings);
      apply(settings);
    };
    ao.lastElementChild?.append(button);
  }
  const range = (id: string, key: RangeKey, fmt: (v: number) => string) => bindRange(id, key, fmt, settings, apply);
  range("s-sens", "sensitivity", FORMAT.sensitivity);
  range("s-fov", "fov", (v) => `${v}°`);
  range("s-vol", "volume", FORMAT.volume);
  extraLevels("s");
  range("s-aura", "auraVolume", FORMAT.volume);
  range("s-effects", "effectsVolume", FORMAT.volume);
  range("s-ambient", "ambientVolume", FORMAT.volume);
  range("s-music", "musicVolume", FORMAT.volume);

  bindOperatorKey(byId("panel-settings"));
  const invert = byId("s-invert", HTMLInputElement);
  invert.checked = settings.invertY;
  invert.addEventListener("change", () => {
    settings.invertY = invert.checked;
    saveSettings(settings);
    apply(settings);
  });
}

const OPERATOR_HINT =
  "Es tu identidad en todas las salas: no la compartas. Pégala en otro navegador o PC para seguir siendo tú.";

/**
 * "Clave de operador" (added at the end of Ajustes): the token that is this player's identity, hidden like a password,
 * to copy it out and to paste one in (taken from another browser or PC: no accounts, no e-mail).
 */
function bindOperatorKey(panel: HTMLElement) {
  const field = document.createElement("div");
  field.className = "field operator-key";
  field.innerHTML = `<label for="s-op">Clave de operador</label>
    <div class="input-row"><input id="s-op" type="password" autocomplete="off" spellcheck="false" />
    <button type="button" class="ghost" id="s-op-copy">Copiar</button>
    <button type="button" class="ghost" id="s-op-apply">Pegar/Aplicar</button></div>
    <p class="hint" id="s-op-hint"></p>`;
  panel.append(field);
  const input = byId("s-op", HTMLInputElement);
  const hint = byId("s-op-hint");
  input.value = getOperatorToken();
  hint.textContent = OPERATOR_HINT;
  byId("s-op-copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(getOperatorToken());
      hint.textContent = "Copiada. Quien la tenga entra como tú: guárdala en un lugar seguro.";
    } catch {
      hint.textContent = "No se pudo copiar: el navegador no deja usar el portapapeles.";
    }
  });
  byId("s-op-apply").addEventListener("click", async () => {
    let raw = input.value;
    if (raw === getOperatorToken()) raw = (await navigator.clipboard?.readText().catch(() => raw)) ?? raw; // nothing typed: paste
    if (raw.trim() === getOperatorToken()) hint.textContent = "Esa ya es tu clave actual.";
    else if (!setOperatorToken(raw)) hint.textContent = "Clave no válida: mínimo 16 caracteres, sin espacios.";
    else hint.textContent = "Clave aplicada: a partir de ahora entras como ese operador.";
    input.value = getOperatorToken();
  });
}

export function extraLevels(prefix: string) {
  const el = byId(`${prefix}-music`);
  if (document.getElementById(`${prefix}-effects`)) return;
  for (const [key, name] of [
    ["aura", "Voz de AURA"],
    ["ambient", "Ambiente"],
    ["effects", "Efectos"],
  ]) {
    const id = `${prefix}-${key}`;
    const pair = `<label for="${id}">${name} <output id="${id}-v"></output></label><input type="range" id="${id}" min="0" max="1" step=".01">`;
    if (prefix === "s") el.parentElement!.insertAdjacentHTML("afterend", `<div class="field">${pair}</div>`);
    else el.insertAdjacentHTML("afterend", pair);
  }
}
