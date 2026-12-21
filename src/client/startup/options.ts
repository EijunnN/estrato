import { Audio } from "../audio/Audio";
import { detectQuality, QUALITY, type QualityLevel, type QualitySettings } from "../render/Quality";
export function menuAudio() {
  const audio = new Audio();
  for (const key of ["pointerdown", "keydown"])
    window.addEventListener(
      key,
      (event) => {
        if (event.isTrusted) audio.init();
      },
      { capture: true },
    );
  window.addEventListener("pagehide", (event) => {
    if (!event.persisted) audio.dispose();
  });
  return audio;
}
export function pickLevel(params: URLSearchParams, quality: QualityLevel | null): QualityLevel {
  const q = params.get("quality");
  if (q === "low" || q === "medium" || q === "high") return q;
  return quality ?? detectQuality();
}

/** Dev overrides, e.g. ?pr=1&bloom=0&shadow=1024&grass=4 */
export function qualityWithOverrides(params: URLSearchParams, l: QualityLevel): QualitySettings {
  const q = { ...QUALITY[l] };
  const num = (k: string) => (params.has(k) ? Number(params.get(k)) : null);
  q.maxPixelRatio = num("pr") ?? q.maxPixelRatio;
  q.shadowMapSize = num("shadow") ?? q.shadowMapSize;
  q.grassDensity = num("grass") ?? q.grassDensity;
  if (params.has("bloom")) q.bloom = params.get("bloom") === "1";
  if (params.has("aa")) q.antialias = params.get("aa") === "1";
  return q;
}
