import { MACHINES } from "../../../shared/data/machines";
import type { MachineState } from "../../../shared/net/protocol";
import type { RailCheck } from "../../../shared/trains/rails";
import type { InteractPrompt } from "../../systems/Interaction";

/** What the crosshair would join: a station or pillar, or a new pillar on the ground or the water. */
export type Target =
  | { kind: "machine"; id: number; check: RailCheck }
  | { kind: "pillar"; at: MachineState; check: RailCheck };

/** The prompt while laying from `from`: what a click would lay (length and cost), or why it cannot. */
export function describe(from: MachineState, target: Target | null, have: number): InteractPrompt {
  if (!target)
    return { key: "🛤", label: `Vía desde ${MACHINES[from.type].name} · apunta a otra estación o pilar, o al suelo` };
  if (!target.check.ok) return { key: "✕", label: target.check.reason };
  const span = `${target.check.path.length.toFixed(0)} m · ${target.check.cost} de ${have} vías`;
  if (target.kind === "pillar") return { key: "CLIC", label: `Pilar y vía · ${span} (+1 pilar) · Clic der. terminar` };
  return { key: "CLIC", label: `Unir · ${span} · Clic der. terminar` };
}
