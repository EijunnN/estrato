import { MACHINES, type MachineType } from "../../shared/data/machines";
import { t } from "../../shared/i18n/t";
import type { Inventory, MachineState } from "../../shared/net/protocol";
import { maxSpan, type WireCheck } from "../../shared/rules/wiring";
import type { InteractPrompt } from "../systems/Interaction";

/** What may stand at the end of a new span: a pole, or a high-voltage tower. */
export type PoleKind = "pole" | "power_tower";

/** What the crosshair would connect to: a machine, or a new pole (or tower, from a tower) on the ground. */
export type Target =
  | { kind: "machine"; id: number; type: MachineType; check: WireCheck }
  | { kind: "pole"; y?: number; x: number; z: number; check: WireCheck; pole: PoleKind };

/** What a click on the ground would place at the end of the span: a tower from a tower (if carried), else a pole. */
export function poleKind(from: Pick<MachineState, "type">, inv: Inventory): PoleKind | null {
  if ((from.type === "power_tower" || from.type === "transformer") && (inv.power_tower ?? 0) > 0) return "power_tower";
  return (inv.pole ?? 0) > 0 ? "pole" : null;
}

/** The prompt while running cable: the span with its maximum (120 m tower to tower, 30 m otherwise) and its cost. */
export function describeWire(fromType: MachineType, target: Target | null, inv: Inventory): InteractPrompt {
  const have = inv.cable ?? 0;
  if (!target) {
    const key = poleKind({ type: fromType }, inv) ? "fieldMore.wpFrom" : "fieldMore.wpFromNoPole";
    return { key: "⚡", label: t(key, { name: MACHINES[fromType].name }) };
  }
  if (!target.check.ok) return { key: "✕", label: target.check.reason };
  const max = maxSpan({ type: fromType }, { type: target.kind === "pole" ? target.pole : target.type });
  const span = t("fieldMore.wpSpan", { m: target.check.meters.toFixed(0), max, cost: target.check.cost, have });
  if (target.kind === "pole") {
    const key = target.pole === "pole" ? "fieldMore.wpPlacePole" : "fieldMore.wpPlaceTower";
    return { key: t("fieldUi.keyClick"), label: t(key, { span }) };
  }
  return { key: t("fieldUi.keyClick"), label: t("fieldMore.wpConnect", { span }) };
}
