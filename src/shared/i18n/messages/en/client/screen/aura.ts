import type { Messages } from "../../../../t";
import type { aura as es } from "../../../es/client/screen/aura";

export const aura: Messages<typeof es> = {
  guided: "Guided expedition",
  context: "Tips only",
  off: "Autonomous operator",
  veteran: "Veteran",
  veteranShort: "Veteran",
  veteranAbout: "Hazards and critical faults only. P opens full diagnostics.",
  guidedShort: "Learner",
  contextShort: "Operator",
  offShort: "Off",
  guidedAbout: "AURA walks you step by step to your first automated line.",
  contextAbout: "No guided mission: only tips based on what you do.",
  offAbout: "AURA off: no guidance or tips.",
  title: "◈ AURA · Suit assistance",
  modeLabel: "AURA mode",
  keys: "U · Repeat　 Shift + U · Change assistance",
  training: "TRAINING　{step}/12",
  link: "ORBITAL LINK",
};
