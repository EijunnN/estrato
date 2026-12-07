import { type Settings, saveSettings } from "../../app/settings";
import type { QualityLevel } from "../../render/Quality";
import { byId } from "../dom";

type RangeKey = "sensitivity" | "fov" | "volume";
const LEVELS: readonly QualityLevel[] = ["low", "medium", "high"];
const isLevel = (v: string | undefined): v is QualityLevel => LEVELS.some((l) => l === v);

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

  const range = (id: string, key: RangeKey, fmt: (v: number) => string) => {
    const el = byId(id, HTMLInputElement);
    const out = byId(`${id}-v`);
    const paint = () => {
      const p = ((Number(el.value) - Number(el.min)) / (Number(el.max) - Number(el.min))) * 100;
      el.style.setProperty("--p", `${p}%`);
      out.textContent = fmt(Number(el.value));
    };
    el.value = String(settings[key]);
    paint();
    el.addEventListener("input", () => {
      settings[key] = Number(el.value);
      paint();
      saveSettings(settings);
      apply(settings);
    });
  };
  range("s-sens", "sensitivity", (v) => `${v.toFixed(2)}×`);
  range("s-fov", "fov", (v) => `${v}°`);
  range("s-vol", "volume", (v) => `${Math.round(v * 100)}%`);

  const invert = byId("s-invert", HTMLInputElement);
  invert.checked = settings.invertY;
  invert.addEventListener("change", () => {
    settings.invertY = invert.checked;
    saveSettings(settings);
    apply(settings);
  });
}
