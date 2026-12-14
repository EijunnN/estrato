import { ITEMS } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { REFINING, refineInputs, refineRecipe } from "../../shared/data/production/refining";
import { techDone } from "../../shared/data/tech";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import { FLUIDS } from "../../shared/refining/fluids";
import { WASTE } from "../../shared/refining/machines";
import { RADIATION } from "../../shared/refining/radiation";
import type { NetworkStats } from "../../shared/rules/network";
import { BYPRODUCT_ROOM } from "../../shared/rules/production";
import { altBadge, altOpen } from "../frontier/frontierState";
import { C } from "../holo/HoloUI";
import { label } from "../holo/pages/chrome";
import type { HoloContext } from "../holo/pages/context";
import { netLine, powerBlock, rows, units } from "../holo/pages/machine/common";
import { fuelButtons, fuelMJ, fuelRows, fuelUnits } from "../holo/pages/machine/power";
import { batchTag, batchTake, loadLabel } from "../holo/pages/tools/transferBatch";
import { duration } from "../machines/machineStatus";

/**
 * Refinery: the recipe picker (alternative ones tagged ALT), its ingredients and fluid, the cycle under way, what it
 * made, its by-product (which stops it when full) and its power.
 */
export function refineryPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const cap = MACHINES.refinery.capacity;
  const r = refineRecipe(m.recipe);
  label(ui, t("plantUi.recipe"), 36, 240);
  REFINING.forEach((option, i) => {
    const x = 36 + (i % 3) * 203;
    const y = 252 + Math.floor(i / 3) * 33;
    const fluid = FLUIDS[option.fluid].color;
    const had = altOpen(option.id, c.tech.sandbox);
    if (option.id === r?.id) {
      ui.fill(x, y, 190, 28, `${fluid}40`);
      ui.stroke(x, y, 190, 28, fluid, 2);
      ui.text(`● ${option.name.toUpperCase()}`, x + 95, y + 15, { size: 13, bold: true, align: "center", maxW: 178 });
    } else {
      const open = had && (!option.tech || techDone(c.tech, option.tech));
      const text = open ? option.name.toUpperCase() : `🔒 ${option.name.toUpperCase()}`;
      ui.button(`op:recipe:${option.id}`, text, x, y, 190, 28, open, fluid, 13);
    }
    if (option.alt) altBadge(ui, x, y, 190, had);
  });
  if (!r) {
    ui.wrap(t("plantUi.pickRefine"), 36, 410, 596, 24, { size: 17, color: C.amber });
    powerBlock(c, m, net, 552);
    return;
  }
  const kind = FLUIDS[r.fluid];
  const ins = refineInputs(r);
  const uses = ins.map(([item, n]) => `${n} ${ITEMS[item].short}`).join(" + ");
  const also = r.extra ? ` + ${r.extra[1]} ${ITEMS[r.extra[0]].short}` : "";
  const line = `${uses} + ${r.litres} L ${kind.name.toLowerCase()} → ${r.outCount} ${ITEMS[r.output].short}${also} · ${r.seconds} s`;
  ui.text(line, 36, 398, { size: 14, color: C.dim, maxW: 596 });
  ins.forEach(([item, per], i) => {
    const y = 422 + i * 38;
    const n = m.input[item] ?? 0;
    label(ui, t("plantUi.inputLabel", { name: ITEMS[item].name.toUpperCase(), n: per }), 36, y);
    ui.text(`${n} / ${cap}`, 476, y, { size: 15, bold: true, align: "right", color: n < per ? C.amber : C.text });
    ui.bar(36, y + 8, 440, 10, n / cap, ITEMS[item].color);
    const have = c.inventory[item] ?? 0;
    const [text, size] = loadLabel(batchTag("load", m, item, c.inventory), have);
    ui.button(`op:load:${item}`, text, 492, y - 10, 140, 30, have > 0 && n < cap, ITEMS[item].color, size);
  });
  const fy = 426 + ins.length * 38;
  const tank = MACHINES.refinery.tank;
  label(ui, `${kind.upper} · ${m.water.toFixed(1)} / ${tank} L`, 36, fy);
  ui.bar(36, fy + 8, 596, 8, m.water / tank, m.water < r.litres ? C.amber : kind.color);
  ui.bar(36, fy + 24, 596, 5, m.progress, m.working ? C.ok : C.dim);
  const spare = r.extra ? (m.output[r.extra[0]] ?? 0) : 0;
  const made = units(m.output) - spare;
  const oy = fy + 50;
  label(ui, t("plantUi.outputLabel", { name: ITEMS[r.output].name.toUpperCase() }), 36, oy);
  ui.text(`${made} / ${cap}`, 476, oy, { size: 15, bold: true, align: "right" });
  ui.bar(36, oy + 8, 440, 10, made / cap, made >= cap ? C.amber : ITEMS[r.output].color);
  const all = made + spare;
  ui.button(
    "op:take",
    all > 0 ? t("plantUi.take", { n: batchTake(all) }) : t("plantUi.empty"),
    492,
    oy - 10,
    140,
    30,
    all > 0,
    C.ok,
  );
  if (r.extra) {
    const full = spare + r.extra[1] > BYPRODUCT_ROOM;
    const vars = { name: ITEMS[r.extra[0]].short.toUpperCase(), n: spare, cap: BYPRODUCT_ROOM };
    const text = t(full ? "plantUi.byproductFull" : "plantUi.byproduct", vars);
    ui.text(text, 36, oy + 34, { size: 14, bold: true, color: full ? C.amber : C.dim });
    ui.bar(396, oy + 29, 236, 8, spare / BYPRODUCT_ROOM, full ? C.amber : ITEMS[r.extra[0]].color);
  }
  powerBlock(c, m, net, oy + 60);
}

/** Reactor: fuel rods and cooling water, output and autonomy, and buttons to load rods. */
export function reactorPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const def = MACHINES.reactor;
  label(ui, t("plantUi.rodsLabel", { n: fuelUnits(m), cap: def.capacity }), 36, 250);
  fuelRows(c, m, def.capacity, 274);
  label(ui, t("plantUi.coolantLabel", { n: m.water.toFixed(1), cap: def.tank }), 36, 340);
  ui.bar(36, 350, 596, 10, m.water / def.tank, m.water < 0.05 ? C.bad : FLUIDS.water.color);
  const kw = m.load * def.outputKW;
  ui.text(`${(kw / 1000).toFixed(2)} / ${def.outputKW / 1000} MW`, 36, 386, { size: 24, bold: true });
  const water = m.load * def.rate;
  const flow = Math.max(0, ...c.pipesOf(m.id).map((p) => p.flow));
  // Its rods at this load (the water keeps coming while the pumps run).
  if (kw > 0)
    ui.text(t("plantUi.endurance", { time: duration((fuelMJ(m) * 1000) / kw) }), 632, 386, {
      size: 15,
      align: "right",
      color: C.dim,
    });
  rows(
    c,
    [
      [t("plantUi.rowLoad"), `${Math.round(m.load * 100)} % · ${Math.round(kw)} kW`],
      [t("plantUi.rowWater"), t("plantUi.waterUse", { use: Math.round(water * 60), flow: Math.round(flow * 60) })],
      [t("plantUi.rowRadiation"), t("plantUi.radiationNear", { r: RADIATION.REACTOR_RADIUS })],
      [t("plantUi.rowGrid"), netLine(net)],
    ],
    410,
  );
  fuelButtons(c, m, def.capacity);
  // Spent fuel: one unit per rod burnt, into its own buffer; full, the reactor stops taking rods.
  const waste = m.output[WASTE.ITEM] ?? 0;
  const full = waste >= WASTE.CAP;
  label(ui, t(full ? "plantUi.wasteLabelFull" : "plantUi.wasteLabel", { n: waste, cap: WASTE.CAP }), 36, 614);
  ui.bar(36, 624, 440, 12, waste / WASTE.CAP, full ? C.bad : ITEMS[WASTE.ITEM].color);
  ui.text(t("plantUi.wasteNote", { r: RADIATION.WASTE_RADIUS }), 36, 652, {
    ...{ size: 13, color: C.dim },
  });
  ui.button(
    "op:take",
    waste > 0 ? t("plantUi.take", { n: batchTake(waste) }) : t("plantUi.noWaste"),
    492,
    606,
    140,
    36,
    waste > 0,
    C.amber,
  );
}
