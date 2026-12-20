import { diagnosis } from "../../shared/control/status";
import { ITEMS } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { FLUIDS } from "../../shared/fluids/kinds";
import { lanesOf } from "../../shared/fluids/taps";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import { flangeFluid, processesOf, processOf, processUnlocked, tankOf } from "../../shared/petro/process";
import type { Process } from "../../shared/petro/recipes";
import type { NetworkStats } from "../../shared/rules/network";
import { C } from "../holo/HoloUI";
import { label } from "../holo/pages/chrome";
import type { HoloContext } from "../holo/pages/context";
import { powerBlock } from "../holo/pages/machine/common";

const perMin = (r: Process, n: number) => Math.round((n * 60) / r.seconds);
/** A recipe's button: what it makes, or for the packers the fluid they handle. */
function recipeName(r: Process) {
  if (r.machine !== "packager" && r.machine !== "unpackager") return r.name;
  const fluid = (r.machine === "packager" ? r.fluids : r.gives)[0]?.[0];
  return fluid ? FLUIDS[fluid].name : r.name;
}
const recipeColor = (r: Process) => {
  const fluid = (r.gives[0] ?? r.fluids[0])?.[0];
  return r.makes[0] ? ITEMS[r.makes[0][0]].color : fluid ? FLUIDS[fluid].color : C.cyan;
};
/** "12 L Crudo → 6 L Nafta + 4 L Fuelóleo pesado + 2 L Gas · cada 6 s". */
function line(r: Process) {
  const wet = (side: Process["fluids"]) => side.map(([f, n]) => `${n} L ${FLUIDS[f].name}`);
  const dry = (side: Process["uses"]) => side.map(([i, n]) => `${n} ${ITEMS[i].short}`);
  const ins = [...dry(r.uses), ...wet(r.fluids)].join(" + ");
  return `${ins} → ${[...dry(r.makes), ...wet(r.gives)].join(" + ")} · ${t("petro.uiEach", { s: r.seconds })}`;
}

/**
 * A plant, left column: its recipes, then every flange with the fluid behind it (what it holds, its nominal flow,
 * amber when an inlet runs short and red when an outlet is full), its solids with their load and collect buttons,
 * the cycle under way and its power network. The headline above says why it stands still, if it does.
 */
export function plantPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const list = processesOf(m.type);
  const r = processOf(m);
  label(ui, t("petro.uiRecipe"), 36, 240);
  const cols = list.length > 4 ? 4 : Math.max(2, list.length);
  const w = (596 - (cols - 1) * 6) / cols;
  list.forEach((o, i) => {
    const [x, y] = [36 + (i % cols) * (w + 6), 250 + Math.floor(i / cols) * 28];
    const open = processUnlocked(o, c.tech);
    const name = recipeName(o).toUpperCase();
    if (o.id === r?.id) {
      ui.fill(x, y, w, 24, `${recipeColor(o)}40`);
      ui.stroke(x, y, w, 24, recipeColor(o), 2);
      ui.text(`● ${name}`, x + w / 2, y + 13, { size: 12, bold: true, align: "center", maxW: w - 10 });
    } else ui.button(`op:recipe:${o.id}`, open ? name : `🔒 ${name}`, x, y, w, 24, open, recipeColor(o), 12);
  });
  let y = 262 + Math.ceil(list.length / cols) * 28;
  if (!r) {
    ui.wrap(t("petro.noRecipe"), 36, y + 16, 596, 24, { size: 17, color: C.amber });
    list.slice(0, 7).forEach((o, i) => {
      ui.text(`${recipeName(o).toUpperCase()} · ${line(o)}`, 36, y + 48 + i * 19, {
        size: 12,
        color: C.dim,
        maxW: 596,
      });
    });
    return powerBlock(c, m, net, 566);
  }
  ui.text(line(r), 36, y, { size: 13, color: C.dim, maxW: 596 });
  y += 18;
  const count = { in: 0, out: 0 };
  for (const lane of lanesOf(m.type)) {
    const f = flangeFluid(m, lane);
    if (!f) continue;
    const kind = FLUIDS[f.fluid];
    ui.region(`fluid:${f.fluid}`, 36, y - 6, 596, 29);
    const [held, cap] = [m.fluids?.[f.fluid] ?? 0, tankOf(m.type, f.litres)];
    const n = ++count[f.flow];
    const bad = f.flow === "out" ? held + f.litres > cap + 1e-9 : held < f.litres - 1e-9;
    const tag = t(f.flow === "in" ? "petro.uiIn" : "petro.uiOut", { n });
    ui.text(`${tag} · ${kind.upper}`, 36, y + 6, { size: 13, bold: true, color: kind.color, maxW: 250 });
    const flow = `${perMin(r, f.litres)} L/min`;
    ui.text(`${Math.floor(held)} / ${cap} L · ${flow}`, 632, y + 6, {
      ...{ size: 13, bold: true, align: "right" },
      color: bad ? (f.flow === "out" ? C.bad : C.amber) : C.text,
    });
    ui.bar(36, y + 14, 596, 7, held / cap, bad && f.flow === "out" ? C.bad : kind.color);
    y += 30;
  }
  for (const [item, per] of r.uses) {
    const [have, held] = [c.inventory[item] ?? 0, m.input[item] ?? 0];
    ui.text(`${ITEMS[item].name.toUpperCase()} ×${per}`, 36, y + 8, { size: 13, bold: true, maxW: 300 });
    ui.text(`${held} / ${MACHINES[m.type].capacity}`, 476, y + 8, {
      ...{ size: 14, bold: true, align: "right", color: held < per ? C.amber : C.text },
    });
    ui.button(`op:load:${item}`, `+ ×${have}`, 492, y - 6, 140, 26, have > 0, ITEMS[item].color, 13);
    y += 30;
  }
  const made = r.makes.reduce((n, [item]) => n + (m.output[item] ?? 0), 0);
  if (r.makes.length) {
    const names = r.makes.map(([item]) => `${ITEMS[item].short.toUpperCase()} ${m.output[item] ?? 0}`).join(" · ");
    ui.text(names, 36, y + 8, { size: 13, bold: true, maxW: 440 });
    ui.button("op:take", t("petro.uiTake"), 492, y - 6, 140, 26, made > 0, C.ok, 13);
    y += 30;
  }
  ui.bar(36, y, 596, 6, m.progress, m.working ? C.ok : C.dim);
  const why = m.working ? undefined : diagnosis(m);
  if (why) ui.text(why, 36, y + 24, { size: 14, color: C.amber, maxW: 342 });
  const stray = Object.values(m.fluids ?? {}).some((n) => (n ?? 0) > 0.5);
  ui.button("op:drain", t("petro.uiDrain"), 392, y + 10, 240, 24, stray, C.bad, 11);
  powerBlock(c, m, net, 566);
}
