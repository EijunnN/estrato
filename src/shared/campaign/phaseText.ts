import { localize } from "../i18n/localize";
import type { ObjectiveDef, PhaseDef } from "./phases";

/** A phase's name and the name and hint of each of its objectives, by objective id. */
export interface PhaseText {
  name: string;
  objectives: Record<string, { name: string; hint: string }>;
}

/** Lays English over a phase and its objectives in place, so every list that holds them reads the active language. */
export function localizePhase(phase: PhaseDef, en: PhaseText): PhaseDef {
  const key = String(phase.n);
  localize("phases", { [key]: phase }, { en: { [key]: { name: en.name } } }, ["name"]);
  const objectives: Record<string, ObjectiveDef> = {};
  for (const o of phase.objectives) objectives[o.id] = o;
  localize("objectives", objectives, { en: en.objectives }, ["name", "hint"]);
  return phase;
}
