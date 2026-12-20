import { shortage } from "../../../shared/control/status";
import { t } from "../../../shared/i18n/t";
import type { BeltState, CableState, MachineState } from "../../../shared/net/protocol";
import { liveCables, networks } from "../../../shared/rules/network";
import { isStore } from "../../../shared/storage/types";
import type { Hint } from "../../aura/guide";

export const fault = new WeakMap<object, Hint>();

// Only trace a live electrical path. Never point through an open switch.
export function lostPower(
  m: MachineState,
  machines: Iterable<MachineState>,
  cables: Iterable<CableState>,
): Hint | undefined {
  if (m.type !== "smelter" || m.powered || m.working || m.standby || m.shed || m.tripped || m.adrift) return;
  const byId = new Map(Array.from(machines, (v) => [v.id, v]));
  const ids = networks(byId.keys(), liveCables(byId, cables)).find((g) => g.includes(m.id));
  const gen = ids?.map((id) => byId.get(id)).find((v) => v?.type === "generator" && shortage(v) === t("status.noFuel"));
  return gen
    ? { line: "fuel", action: t("hud.refuelLine"), target: { machine: gen } }
    : { line: "power", action: t("hud.restoreLine"), target: { machine: m } };
}

export function firstRoute(
  belts: Iterable<BeltState>,
  machine: (id: number) => MachineState | undefined,
  seen: ReadonlySet<string> = new Set(),
) {
  for (const b of belts) {
    if (!b.items.length || machine(b.from)?.type !== "smelter") continue;
    const end = machine(b.to);
    if (!end || !(isStore(end.type) || end.type === "nexus")) continue;
    if (seen.has(isStore(end.type) ? "store" : "nexus")) continue;
    const item = b.items.find((v) => v.item === "ferrite_ingot" || v.item === "copper_ingot");
    if (item) return { belt: b.id, id: item.id, store: isStore(end.type), source: b.from };
  }
}
