import { FIELD } from "./field";
import { HOLO } from "./holo";
import { industry } from "./industry";
import { SCREEN } from "./screen";
import { VOICE } from "./voice";

/** What the client itself writes on screen: lobby and HUD, the holographic terminal, the machines in the field. */
export const CLIENT = { industry, ...SCREEN, ...HOLO, ...FIELD, ...VOICE };
