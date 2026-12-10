import { ITEMS } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { REFINING, refineRecipe } from "../../shared/data/production/refining";
import { techDone } from "../../shared/data/tech";
import type { MachineState } from "../../shared/net/protocol";
import { FLUIDS } from "../../shared/refining/fluids";
import { RADIATION } from "../../shared/refining/radiation";
import type { NetworkStats } from "../../shared/rules/network";
import { C } from "../holo/HoloUI";
import { label } from "../holo/pages/chrome";
import type { HoloContext } from "../holo/pages/context";
import { netLine, powerBlock, rows, units } from "../holo/pages/machine/common";
import { fuelButtons, fuelMJ, fuelRows, fuelUnits } from "../holo/pages/machine/power";
import { batchTag, batchTake, loadLabel } from "../holo/pages/tools/transferBatch";
import { duration } from "../machines/machineStatus";

const PICK_FIRST =
  "Elige qué refina: lavados de mena con agua (más lingotes por mena), polímero con gas y carbón, o barras de combustible.";

/** Refinery: the recipe picker, its ingredient and fluid, the cycle under way, what it made and its power. */
export function refineryPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const cap = MACHINES.refinery.capacity;
  const r = refineRecipe(m.recipe);
  label(ui, "RECETA", 36, 240);
  REFINING.forEach((option, i) => {
    const x = 36 + (i % 3) * 203;
    const y = 252 + Math.floor(i / 3) * 46;
    const out = ITEMS[option.output];
    const fluid = FLUIDS[option.fluid].color;
    if (option.id === r?.id) {
      ui.fill(x, y, 190, 38, `${fluid}40`);
      ui.stroke(x, y, 190, 38, fluid, 2);
      ui.text(`● ${option.name.toUpperCase()}`, x + 95, y + 20, { size: 14, bold: true, align: "center" });
    } else {
      const open = !option.tech || techDone(c.tech, option.tech);
      const text = open ? option.name.toUpperCase() : `🔒 ${out.short.toUpperCase()}`;
      ui.button(`op:recipe:${option.id}`, text, x, y, 190, 38, open, fluid, 15);
    }
  });
  if (!r) {
    ui.wrap(PICK_FIRST, 36, 370, 596, 24, { size: 17, color: C.amber });
    powerBlock(c, m, net, 552);
    return;
  }
  const kind = FLUIDS[r.fluid];
  ui.text(
    `${r.inCount} ${ITEMS[r.input].short} + ${r.litres} L ${kind.name.toLowerCase()} → ${r.outCount} ${ITEMS[r.output].short} · ${r.seconds} s`,
    36,
    366,
    { size: 15, color: C.dim },
  );
  const n = m.input[r.input] ?? 0;
  label(ui, `ENTRADA · ${ITEMS[r.input].name.toUpperCase()} ×${r.inCount}`, 36, 398);
  ui.text(`${n} / ${cap}`, 476, 398, { size: 16, bold: true, align: "right", color: n < r.inCount ? C.amber : C.text });
  ui.bar(36, 408, 440, 14, n / cap, ITEMS[r.input].color);
  const have = c.inventory[r.input] ?? 0;
  const [text, size] = loadLabel(batchTag("load", m, r.input, c.inventory), have);
  ui.button(`op:load:${r.input}`, text, 492, 390, 140, 36, have > 0 && n < cap, ITEMS[r.input].color, size);
  const tank = MACHINES.refinery.tank;
  label(ui, `${kind.upper} · ${m.water.toFixed(1)} / ${tank} L`, 36, 446);
  ui.bar(36, 456, 596, 10, m.water / tank, m.water < r.litres ? C.amber : kind.color);
  ui.bar(36, 480, 596, 6, m.progress, m.working ? C.ok : C.dim);
  const made = units(m.output);
  label(ui, `SALIDA · ${ITEMS[r.output].name.toUpperCase()}`, 36, 510);
  ui.text(`${made} / ${cap}`, 476, 510, { size: 16, bold: true, align: "right" });
  ui.bar(36, 520, 440, 14, made / cap, made >= cap ? C.amber : ITEMS[r.output].color);
  ui.button("op:take", made > 0 ? `RECOGER ×${batchTake(made)}` : "VACÍA", 492, 502, 140, 36, made > 0, C.ok);
  powerBlock(c, m, net, 562);
}

/** Reactor: fuel rods and cooling water, output and autonomy, and buttons to load rods. */
export function reactorPanel(c: HoloContext, m: MachineState, net: NetworkStats) {
  const { ui } = c;
  const def = MACHINES.reactor;
  label(ui, `BARRAS DE COMBUSTIBLE · ${fuelUnits(m)} / ${def.capacity}`, 36, 250);
  fuelRows(c, m, def.capacity, 274);
  label(ui, `REFRIGERACIÓN · ${m.water.toFixed(1)} / ${def.tank} L`, 36, 322);
  ui.bar(36, 334, 596, 14, m.water / def.tank, m.water < 0.05 ? C.bad : FLUIDS.water.color);
  const kw = m.load * def.outputKW;
  ui.text(`${(kw / 1000).toFixed(2)} / ${def.outputKW / 1000} MW`, 36, 378, { size: 26, bold: true });
  const water = m.load * def.rate;
  const flow = Math.max(0, ...c.pipesOf(m.id).map((p) => p.flow));
  // Its rods at this load (the water keeps coming while the pumps run).
  if (kw > 0)
    ui.text(`Autonomía ≈ ${duration((fuelMJ(m) * 1000) / kw)}`, 632, 378, {
      size: 15,
      align: "right",
      color: C.dim,
    });
  rows(
    c,
    [
      ["Carga", `${Math.round(m.load * 100)} % · ${Math.round(kw)} kW`],
      ["Agua", `gasta ${Math.round(water * 60)} L/min · llegan ${Math.round(flow * 60)} L/min`],
      ["Radiación", `${RADIATION.REACTOR_RADIUS} m mientras funciona · respirador`],
      ["Red", netLine(net)],
    ],
    406,
  );
  fuelButtons(c, m, def.capacity);
}
