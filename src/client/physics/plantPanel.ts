import { diagnosis } from "../../shared/control/status";
import { ITEMS } from "../../shared/data/items";
import type { MachineState } from "../../shared/net/protocol";
import { PLANTS, type Plant, powerText } from "../../shared/physics/energy";
import type { NetworkStats } from "../../shared/rules/network";
import { C } from "../holo/HoloUI";
import { label } from "../holo/pages/chrome";
import type { HoloContext } from "../holo/pages/context";
import { netLine, rows } from "../holo/pages/machine/common";
import { fuelButtons, fuelMJ, fuelRows, fuelUnits } from "../holo/pages/machine/power";
import { duration } from "../machines/machineStatus";

/** What a plant gives now and how long it can keep it up (s): its fuel, or its water if no more arrives. */
export function plantReadout(m: MachineState, type: Plant, inflow: number) {
  const def = PLANTS[type];
  const kw = m.working ? m.load * def.outputKW : 0;
  const water = m.working ? m.load * def.rate : 0;
  const fuelLeft = kw > 0 ? (fuelMJ(m) * 1000 * def.fuelEfficiency) / kw : Infinity;
  const waterLeft = water > inflow + 0.01 ? m.water / (water - inflow) : Infinity;
  return { kw, water, fuelLeft, waterLeft, left: Math.min(fuelLeft, waterLeft) };
}

/** Fusion and antimatter plants: output and load, fuel reserve and autonomy, cooling water, and why it stopped. */
export function plantPanel(c: HoloContext, m: MachineState, type: Plant, net: NetworkStats) {
  const { ui } = c;
  const def = PLANTS[type];
  const color = ITEMS[type].color;
  const inflow = Math.max(0, ...c.pipesOf(m.id).map((p) => p.flow));
  const r = plantReadout(m, type, inflow);
  const why = diagnosis(m);
  label(ui, "POTENCIA ENTREGADA", 36, 250);
  ui.text(powerText(r.kw, def.outputKW), 36, 284, { size: 26, bold: true });
  ui.text(m.working ? `${Math.round(m.load * 100)} % de carga` : (why ?? "Sin demanda"), 632, 284, {
    size: 17,
    align: "right",
    color: m.working ? C.dim : why && why !== "Sin demanda" ? C.bad : C.amber,
  });
  ui.bar(36, 296, 596, 10, m.working ? m.load : 0, color);
  label(ui, `COMBUSTIBLE · ${fuelUnits(m)} / ${def.capacity}`, 36, 330);
  fuelRows(c, m, def.capacity, 348);
  label(ui, `AGUA DE REFRIGERACIÓN · ${m.water.toFixed(1)} / ${def.tank} L`, 36, 396);
  ui.bar(36, 406, 596, 10, m.water / def.tank, m.water < 1 ? C.bad : ITEMS.pump.color);
  const limit = r.waterLeft < r.fuelLeft ? " (agua)" : "";
  rows(
    c,
    [
      ["Autonomía", Number.isFinite(r.left) ? `${duration(r.left)}${limit}` : `${Math.round(fuelMJ(m))} MJ en reserva`],
      ["Agua", `gasta ${Math.round(r.water * 60)} L/min · llegan ${Math.round(inflow * 60)} L/min`],
      ["Red", netLine(net)],
    ],
    440,
  );
  fuelButtons(c, m, def.capacity);
}
