import { t } from "../../../shared/i18n/t";
import type { MachineState } from "../../../shared/net/protocol";
import type { ScreenFace } from "../machineStatus";

/** A paused machine's display: what it holds as usual, under an amber standby headline. */
export function standbyFace(m: MachineState, face: ScreenFace | null): ScreenFace | null {
  return m.standby && face ? { ...face, tone: "warn", status: t("fieldUi.faceStandby") } : face;
}
