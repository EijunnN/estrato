import type { Settings } from "../../app/settings";
import { mark } from "../../i18n/dom";
import { byId } from "../dom";
import { bindRange, extraLevels, FORMAT } from "./settingsPanel";

export interface PauseActions {
  /** Back to the game (takes the mouse again). */
  resume: () => void;
  /** Leave the room for the main menu. */
  leave: () => void;
  /** A room kept on this device: save it now (adds "Guardar partida"). */
  save?: () => Promise<void>;
}

/**
 * The pause screen (Esc): volume and mouse sensitivity, live (saved and applied as they move, like Ajustes), "Volver
 * al juego" (or a click beside the card) and "Volver al menú principal". Returns a function that refreshes the
 * sliders from the settings, to call each time it shows.
 */
export function bindPausePanel(settings: Settings, apply: (s: Settings) => void, act: PauseActions) {
  extraLevels("p");
  const reload = [
    bindRange("p-aura", "auraVolume", FORMAT.volume, settings, apply),
    bindRange("p-effects", "effectsVolume", FORMAT.volume, settings, apply),
    bindRange("p-ambient", "ambientVolume", FORMAT.volume, settings, apply),
    bindRange("p-vol", "volume", FORMAT.volume, settings, apply),
    bindRange("p-music", "musicVolume", FORMAT.volume, settings, apply),
    bindRange("p-sens", "sensitivity", FORMAT.sensitivity, settings, apply),
  ];
  const pause = byId("pause");
  const tabs = byId("p-tabs").querySelectorAll("button");
  function select(index: number) {
    tabs.forEach((tab, i) => {
      tab.classList.toggle("on", i === index);
      tab.setAttribute("aria-pressed", String(i === index));
      byId(tab.getAttribute("aria-controls")!).hidden = i !== index;
    });
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => select(i));
  });
  pause.addEventListener("click", (e) => {
    if (e.target === pause) act.resume();
  });
  byId("p-resume", HTMLButtonElement).addEventListener("click", act.resume);
  const leave = byId("p-leave", HTMLButtonElement);
  leave.addEventListener("click", () => {
    leave.disabled = true;
    mark(leave, "pause.leaving");
    act.leave();
  });
  const save = act.save;
  if (save) {
    const button = Object.assign(document.createElement("button"), {
      type: "button",
      className: "ghost",
      id: "p-save",
    });
    mark(button, "pause.save");
    byId("p-actions").prepend(button);
    button.addEventListener("click", async () => {
      mark(button, "pause.saving");
      mark(
        button,
        await save().then(
          () => "pause.saved" as const,
          () => "pause.saveFail" as const,
        ),
      );
      setTimeout(() => mark(button, "pause.save"), 1800);
    });
  }
  return () => {
    select(0);
    for (const r of reload) r();
    void save?.().catch(() => undefined); // pausing a local room saves it
  };
}
