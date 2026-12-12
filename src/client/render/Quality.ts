export type QualityLevel = "low" | "medium" | "high";

export interface QualitySettings {
  level: QualityLevel;
  maxPixelRatio: number;
  shadowMapSize: number;
  shadowDistance: number;
  grassDensity: number; // blades per m²
  grassRadius: number; // meters around the player
  ao: boolean;
  bloom: boolean;
  antialias: boolean;
}

export const QUALITY: Record<QualityLevel, QualitySettings> = {
  low: {
    level: "low",
    ao: false,
    maxPixelRatio: 1,
    shadowMapSize: 1024,
    shadowDistance: 40,
    grassDensity: 5,
    grassRadius: 36,
    bloom: false,
    antialias: false,
  },
  medium: {
    level: "medium",
    ao: false,
    maxPixelRatio: 1.5,
    shadowMapSize: 2048,
    shadowDistance: 60,
    grassDensity: 8,
    grassRadius: 48,
    bloom: true,
    antialias: true,
  },
  high: {
    level: "high",
    ao: true,
    maxPixelRatio: 2,
    shadowMapSize: 4096,
    shadowDistance: 80,
    grassDensity: 12,
    grassRadius: 60,
    bloom: true,
    antialias: true,
  },
};

export function detectQuality(): QualityLevel {
  const saved = localStorage.getItem("estrato.quality");
  if (saved === "low" || saved === "medium" || saved === "high") return saved;
  const cores = navigator.hardwareConcurrency ?? 4;
  const mobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
  if (mobile || cores <= 4) return "low";
  return cores >= 12 ? "high" : "medium";
}
