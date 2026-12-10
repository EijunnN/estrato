import type { Settings } from "../../app/settings";
import { byId } from "../dom";
import { bindRange, FORMAT } from "./settingsPanel";

export interface PauseActions {
  /** Back to the game (takes the mouse again). */
  resume: () => void;
  /** Leave the room for the main menu. */
  leave: () => void;
}

/**
 * The pause screen (Esc): volume and mouse sensitivity, live (saved and applied as they move, like Ajustes), "Volver
 * al juego" (or a click beside the card) and "Volver al menú principal". Returns a function that refreshes the
 * sliders from the settings, to call each time it shows.
 */
export function bindPausePanel(settings: Settings, apply: (s: Settings) => void, act: PauseActions) {
  const reload = [
    bindRange("p-vol", "volume", FORMAT.volume, settings, apply),
    bindRange("p-music", "musicVolume", FORMAT.volume, settings, apply),
    bindRange("p-sens", "sensitivity", FORMAT.sensitivity, settings, apply),
  ];
  const pause = byId("pause");
  pause.addEventListener("click", (e) => {
    if (e.target === pause) act.resume();
  });
  byId("p-resume", HTMLButtonElement).addEventListener("click", act.resume);
  const leave = byId("p-leave", HTMLButtonElement);
  leave.addEventListener("click", () => {
    leave.disabled = true;
    leave.textContent = "Guardando y saliendo…";
    act.leave();
  });
  return () => {
    for (const r of reload) r();
  };
}
