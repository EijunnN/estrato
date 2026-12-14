import type { MsgKey } from "../../../shared/i18n/t";
import { getOperatorToken, setOperatorToken } from "../../app/identity";
import { type Settings, saveSettings } from "../../app/settings";
import { mark, translateDom } from "../../i18n/dom";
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
  const light = (v: QualityLevel) => {
    for (const b of seg.querySelectorAll<HTMLButtonElement>("button")) b.classList.toggle("on", b.dataset.v === v);
  };
  light(activeLevel);
  seg.addEventListener("click", (e) => {
    const v = e.target instanceof HTMLElement ? e.target.dataset.v : undefined;
    if (!isLevel(v)) return;
    settings.quality = v;
    saveSettings(settings);
    light(v);
    mark(hint, v === activeLevel ? "lobby.qualityHint" : "lobbyMore.qualityReload");
  });

  const ao = document.createElement("div");
  ao.className = "field";
  ao.innerHTML =
    '<span class="label" data-t="lobbyMore.ssao"></span><div class="segmented" role="group" data-t-aria-label="lobbyMore.ssaoLabel"></div>';
  translateDom(ao);
  hint.parentElement?.after(ao);
  for (const [label, value] of [
    ["lobbyMore.ssaoAuto", null],
    ["lobbyMore.ssaoYes", true],
    ["lobbyMore.ssaoNo", false],
  ] as const) {
    const button = document.createElement("button");
    button.type = "button";
    mark(button, label);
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

/**
 * "Clave de operador" (added at the end of Ajustes): the token that is this player's identity, hidden like a password,
 * to copy it out and to paste one in (taken from another browser or PC: no accounts, no e-mail).
 */
function bindOperatorKey(panel: HTMLElement) {
  const field = document.createElement("div");
  field.className = "field operator-key";
  field.innerHTML = `<label for="s-op" data-t="lobbyMore.opKey"></label>
    <div class="input-row"><input id="s-op" type="password" autocomplete="off" spellcheck="false" />
    <button type="button" class="ghost" id="s-op-copy" data-t="lobbyMore.opCopy"></button>
    <button type="button" class="ghost" id="s-op-apply" data-t="lobbyMore.opApply"></button></div>
    <p class="hint" id="s-op-hint" data-t="lobbyMore.opHint"></p>`;
  translateDom(field);
  panel.append(field);
  const input = byId("s-op", HTMLInputElement);
  const hint = byId("s-op-hint");
  input.value = getOperatorToken();
  byId("s-op-copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(getOperatorToken());
      mark(hint, "lobbyMore.opCopied");
    } catch {
      mark(hint, "lobbyMore.opCopyFail");
    }
  });
  byId("s-op-apply").addEventListener("click", async () => {
    let raw = input.value;
    if (raw === getOperatorToken()) raw = (await navigator.clipboard?.readText().catch(() => raw)) ?? raw; // nothing typed: paste
    if (raw.trim() === getOperatorToken()) mark(hint, "lobbyMore.opSame");
    else if (!setOperatorToken(raw)) mark(hint, "lobbyMore.opBad");
    else mark(hint, "lobbyMore.opApplied");
    input.value = getOperatorToken();
  });
}

export function extraLevels(prefix: string) {
  const el = byId(`${prefix}-music`);
  if (document.getElementById(`${prefix}-effects`)) return;
  for (const [key, name] of [
    ["aura", "pause.voiceAura"],
    ["ambient", "pause.ambient"],
    ["effects", "pause.effects"],
  ] as const satisfies ReadonlyArray<readonly [string, MsgKey]>) {
    const id = `${prefix}-${key}`;
    const pair = `<label for="${id}"><bdi data-t="${name}"></bdi> <output id="${id}-v"></output></label><input type="range" id="${id}" min="0" max="1" step=".01">`;
    if (prefix === "s") el.parentElement!.insertAdjacentHTML("afterend", `<div class="field">${pair}</div>`);
    else el.insertAdjacentHTML("afterend", pair);
  }
  translateDom(document); // the new rows sit beside the music one, not inside it
}
