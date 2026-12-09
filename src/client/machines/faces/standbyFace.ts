import type { MachineState } from "../../../shared/net/protocol";
import type { ScreenFace } from "../machineStatus";

/** A paused machine's display: what it holds as usual, under an amber EN ESPERA headline. */
export function standbyFace(m: MachineState, face: ScreenFace | null): ScreenFace | null {
  return m.standby && face ? { ...face, tone: "warn", status: "EN ESPERA" } : face;
}
