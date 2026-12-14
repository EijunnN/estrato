import { ES } from "../../shared/i18n/messages/es";
import { type Dictionary, t } from "../../shared/i18n/t";

/** A line AURA speaks, by key: its subtitle is `auraSay.<key>` and its clip one .mp3 per language (see voice.ts). */
export type Line = keyof Dictionary["auraSay"];

/** Every line with its subtitle, read in the language of the moment it is asked for. */
export const lines = {} as Readonly<Record<Line, string>>;
for (const key of Object.keys(ES.auraSay) as Line[])
  Object.defineProperty(lines, key, { enumerable: true, get: () => t(`auraSay.${key}`) });
