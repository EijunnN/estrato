import type { Locale } from "../../shared/i18n/locale";
import type { QualityLevel } from "../render/Quality";

/** Player preferences, persisted locally. */
export interface Settings {
  name: string;
  hue: number;
  ao: boolean | null;
  quality: QualityLevel | null; // null = auto-detect
  sensitivity: number; // 0.2 .. 3 (1 = default)
  fov: number; // degrees
  volume: number; // 0..1
  effectsVolume: number;
  ambientVolume: number;
  auraVolume: number;
  auraMode: "guided" | "context" | "veteran" | "off";
  musicVolume: number; // 0..1
  invertY: boolean;
  /** null = never chosen: follows the browser (client/i18n/language.ts). */
  lang: Locale | null;
}

const KEY = "estrato.settings.v1";
const DEFAULTS: Settings = {
  name: "",
  hue: 24,
  ao: null,
  quality: null,
  sensitivity: 1,
  fov: 78,
  volume: 0.8,
  effectsVolume: 1,
  ambientVolume: 1,
  auraVolume: 0.85,
  auraMode: "guided",
  musicVolume: 0.65,
  invertY: false,
  lang: null,
};

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    /* private mode / corrupted: fall back */
  }
  return { ...DEFAULTS, name: `Pionero${Math.floor(Math.random() * 900 + 100)}` };
}

export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}
