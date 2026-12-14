import type { Messages } from "../../../../t";
import type { pause as es } from "../../../es/client/screen/pause";

export const pause: Messages<typeof es> = {
  title: "Options",
  tabGame: "Game",
  tabSettings: "Settings",
  music: "Music",
  sens: "Sensitivity",
  report: "Report a problem",
  leave: "Back to main menu",
  resume: "Back to game",
  leaving: "Saving and leaving…",
  save: "Save game",
  saving: "Saving…",
  saved: "Saved on this device ✓",
  saveFail: "Could not save",
  voiceAura: "AURA voice",
  ambient: "Ambient",
  effects: "Effects",
};
