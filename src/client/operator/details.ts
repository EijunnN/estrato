import { MACHINES } from "../../shared/data/machines";
import { RECIPES } from "../../shared/data/recipes";
import { TECH_BY_ID, techDone } from "../../shared/data/tech";
import { isFluid } from "../../shared/fluids/kinds";
import { t as op } from "../../shared/i18n/t";
import { matches, type Step } from "../../shared/operator/chain";
import { modules } from "../../shared/orbit/catalog";
import { C } from "../holo/HoloUI";
import type { HoloContext } from "../holo/pages/context";
import { fmt, kit, nameOf, unit } from "./words";
export function details(c: HoloContext, s: Step, loop: boolean, steps: Step[]) {
  const { ui } = c;
  const item = kit(s);
  const tech = [RECIPES.find((r) => r.output === item)?.tech, s.tech].find((id) => id && !techDone(c.tech, id));
  const title = s.module ? modules[s.module] : s.machine ? MACHINES[s.machine].name : nameOf(s.product);
  ui.text(title, 918, 130, { size: 23, bold: true, maxW: 322 });
  ui.text(op("operator.atFullLoad"), 918, 169, { size: 14, color: C.cyan });
  ui.text(s.rate ? `${fmt(s.rate)} ${unit(s.product)}` : op("operator.externalSupply"), 918, 198, {
    size: 21,
    bold: true,
  });
  let running = 0;
  if (s.machine) for (const m of c.machines()) if (m.type === s.machine && matches(s, m)) running++;
  if (s.machine)
    ui.text(`×${s.units}   ·   ${s.kw} kW   ·   ${running} ${op("operator.running")}`, 918, 234, {
      size: 16,
      color: C.ok,
      maxW: 320,
    });
  if (s.module) ui.text(`×${s.units} · ${s.kw / 1000} MW`, 918, 234, { size: 17, color: C.ok });
  if (s.lines)
    ui.text(
      `${op("operator.minimum")} · ${s.lines} × ${isFluid(s.product) ? op("operator.pipe") : op("operator.belt")} Mk.1`,
      918,
      268,
      { size: 16, color: C.dim },
    );
  if (tech && !techDone(c.tech, tech))
    ui.button(`research-go:${tech}`, TECH_BY_ID[tech].name, 918, 289, 320, 36, true, C.amber, 16);
  ui.text(op("operator.flowPerMinute"), 652, 411, { size: 15, color: C.cyan, bold: true });
  const cols = s.inputs.length > 2 ? 2 : 1;
  const h = Math.min(40, 88 / Math.ceil(s.inputs.length / cols));
  s.inputs.forEach(([p, n], i) => {
    const at = steps.findIndex((row) => row.product === p);
    const label = fmt(n * s.need) + (isFluid(p) ? " L " : " ") + nameOf(p);
    ui.button(
      `step:${at}`,
      label,
      652 + (i % cols) * 183,
      430 + Math.floor(i / cols) * h,
      366 / cols - 6,
      h - 4,
      at >= 0,
      C.cyan,
      14,
    );
  });
  if (!s.inputs.length) ui.text(title, 652, 470, { size: 16, maxW: 350 });
  ui.text("→", 1022, 470, { size: 21, color: C.ok });
  ui.text(
    s.product === "turbine"
      ? `${fmt(s.need)} kW`
      : fmt(s.need) + (isFluid(s.product) ? " L " : " ") + nameOf(s.product),
    1050,
    470,
    { size: 16, maxW: 190, color: C.ok, bold: true },
  );
  const note = loop
    ? op("operator.returnLoopCheckExternalInputs")
    : s.secondary
      ? op("operator.provideOutletsForCoProducts")
      : s.product === "turbine"
        ? op("operator.startThePumpWithExternalPower")
        : op("operator.nominalCapacityWithoutUpgradesRunningMachines");
  ui.wrap(note, 652, 523, 580, 20, { size: 15, color: C.amber });
  ui.text(op("operator.tasksMissingKitsExcludingSpansAnd"), 652, 580, { size: 14, color: C.dim });
}
