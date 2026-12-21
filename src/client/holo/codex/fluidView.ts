import { MACHINES, type MachineType } from "../../../shared/data/machines";
import { FLUID_KINDS, FLUIDS, type FluidKind } from "../../../shared/fluids/kinds";
import { t } from "../../../shared/i18n/t";
import { PROCESSES } from "../../../shared/petro/recipes";
import { BURNERS, WELLS } from "../../../shared/petro/types";
import { C } from "../HoloUI";
import type { HoloContext } from "../pages/context";
import type { ScrollList } from "../pages/scroll/scrollList";

export function fluidRoutes(kind: FluidKind) {
  const rows: { type: MachineType; source: boolean; detail: string }[] = [];
  function add(type: MachineType, source: boolean, detail = "") {
    rows.push({ type, source, detail });
  }
  const wells: readonly MachineType[] =
    kind === "crude"
      ? WELLS
      : kind === "gas"
        ? ["gas_collector"]
        : kind === "water"
          ? ["pump", "pump2", "pump3", "pump4"]
          : [];
  for (const m of wells) add(m, true, `${Math.round(MACHINES[m].rate * 60)} L/min`);
  for (const r of PROCESSES)
    for (const source of [true, false]) {
      const n = (source ? r.gives : r.fluids).find(([f]) => f === kind)?.[1];
      if (n) add(r.machine, source, `${r.name} · ${Math.round((n * 60) / r.seconds)} L/min`);
    }
  for (const type of BURNERS) if (MACHINES[type].fluidPorts?.some((p) => p.accepts?.includes(kind))) add(type, false);
  if (kind === "water")
    for (const type of ["turbine", "thermal", "concrete_plant", "reactor"] as const) add(type, false);
  if (kind === "gas") add("refinery", false);
  return rows.sort((a, b) => Number(b.source) - Number(a.source));
}

import { t as op } from "../../../shared/i18n/t";
export function fluidView({ ui }: HoloContext, list: ScrollList, kind: FluidKind) {
  ui.button(`plan:${kind}`, op("operator.plan"), 940, 108, 282, 50, true, C.cyan, 17);
  const f = FLUIDS[kind];
  ui.text(t("petro.fluidIndex"), 218, 134, { size: 21, bold: true, color: C.cyan });
  FLUID_KINDS.forEach(
    (id, i) =>
      void ui.button(
        `fluid:${id}`,
        FLUIDS[id].upper,
        36,
        183 + i * 39,
        264,
        34,
        true,
        id === kind ? C.ok : FLUIDS[id].color,
        14,
      ),
  );
  ui.text(f.name, 336, 200, { size: 31, bold: true, color: f.color });
  ui.text(f.mj ? `${f.mj} MJ/L` : "", 1220, 200, { size: 19, align: "right" });
  ui.wrap(f.description, 336, 242, 866, 24, { size: 17 });
  const rows = fluidRoutes(kind);
  const start = list.fit(kind, rows.length, 7);
  rows.slice(start, start + 7).forEach(({ type, source, detail }, i) => {
    const y = 310 + i * 48;
    const m = MACHINES[type];
    ui.text(t(source ? "petro.sources" : "petro.sinks"), 336, y + 20, { size: 14, color: source ? C.ok : C.amber });
    ui.button(`codex:${m.item}`, m.name, 480, y, 322, 40, true, C.cyan, 15);
    ui.text(detail, 820, y + 20, { size: 14, maxW: 372, color: C.text });
  });
  list.draw(ui);
}
