import { MACHINES } from "../../../shared/data/machines";
import { t } from "../../../shared/i18n/t";
import type { MachineState } from "../../../shared/net/protocol";
import type { RailCheck } from "../../../shared/trains/rails";
import type { InteractPrompt } from "../../systems/Interaction";

/** What the crosshair would join: a station or pillar, or a new pillar on the ground or the water. */
export type Target =
  | { kind: "machine"; id: number; check: RailCheck }
  | { kind: "pillar"; at: MachineState; check: RailCheck };

/** The prompt while laying from `from`: what a click would lay (length and cost), or why it cannot. */
export function describe(from: MachineState, target: Target | null, have: number): InteractPrompt {
  if (!target) return { key: "🛤", label: t("fieldUi.trFrom", { name: MACHINES[from.type].name }) };
  if (!target.check.ok) return { key: "✕", label: target.check.reason };
  const span = t("fieldUi.trSpan", { len: target.check.path.length.toFixed(0), cost: target.check.cost, have });
  if (target.kind === "pillar") return { key: t("fieldUi.keyClick"), label: t("fieldUi.trPillar", { span }) };
  return { key: t("fieldUi.keyClick"), label: t("fieldUi.trJoin", { span }) };
}
