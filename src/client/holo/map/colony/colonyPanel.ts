import { ITEMS } from "../../../../shared/data/items";
import { C } from "../../HoloUI";
import { label } from "../../pages/chrome";
import type { HoloContext } from "../../pages/context";
import { type ColonyStats, colonyStats, power } from "./colonyStats";

/** Worked out at most this often (s): the map redraws as the cursor moves. */
const EVERY = 0.5;
let cached: { at: number; stats: ColonyStats } | null = null;

/** COLONIA: the room's power over all its networks and its top production per minute, live. */
export function drawColonyPanel(c: HoloContext, x: number, right: number, top: number) {
  const { ui, map } = c;
  if (!cached || Math.abs(c.time - cached.at) > EVERY)
    cached = { at: c.time, stats: colonyStats(map.feeds.machines(), map.feeds.cables()) };
  const s = cached.stats;
  const w = right - x;
  label(ui, "ENERGÍA", x, top);
  ui.text(power(s.capacityKW), x, top + 38, { size: 30, bold: true });
  ui.text("capacidad", right, top + 38, { size: 14, color: C.dim, align: "right" });
  const load = s.capacityKW > 0 ? s.demandKW / s.capacityKW : s.demandKW > 0 ? 1 : 0;
  const tone = load > 1 ? C.bad : load > 0.85 ? C.amber : C.ok;
  ui.text(`Demanda ${power(s.demandKW)}`, x, top + 70, { size: 16, bold: true, color: tone });
  ui.text(`${Math.round(load * 100)} %`, right, top + 70, { size: 16, bold: true, color: tone, align: "right" });
  ui.bar(x, top + 82, w, 8, load, tone);
  const mj = `Baterías ${s.storedMJ.toFixed(1)} / ${s.storeMJ.toFixed(0)} MJ`;
  ui.text(s.storeMJ > 0 ? mj : "Sin baterías", x, top + 112, { size: 15, color: s.storeMJ > 0 ? C.text : C.dim });
  if (s.storeMJ > 0) ui.bar(x, top + 122, w, 6, s.storedMJ / s.storeMJ, C.amber);
  const trouble = s.overloaded + s.unpowered;
  ui.text(`${s.networks} ${s.networks === 1 ? "red" : "redes"}`, x, top + 150, { size: 15, bold: true });
  const warn = [
    s.overloaded ? `⚠ ${s.overloaded} sobrecargada${s.overloaded > 1 ? "s" : ""}` : "",
    s.unpowered ? `${s.unpowered} sin energía` : "",
  ];
  ui.text(trouble ? warn.filter(Boolean).join(" · ") : "todas al día", right, top + 150, {
    ...{ size: 14, bold: !!trouble, align: "right" as const },
    color: trouble ? C.bad : C.ok,
  });

  label(ui, "PRODUCCIÓN / MIN", x, top + 184);
  if (!s.production.length) ui.text("Nada fabricándose ahora", x, top + 216, { size: 15, color: C.dim });
  const most = s.production[0]?.[1] ?? 1;
  s.production.forEach(([item, perMin], i) => {
    const y = top + 206 + i * 40;
    ui.itemIcon(item, x, y, 26);
    ui.text(ITEMS[item].short, x + 36, y + 9, { size: 15, bold: true });
    ui.text(perMin >= 10 ? perMin.toFixed(0) : perMin.toFixed(1), right, y + 9, {
      size: 16,
      bold: true,
      align: "right",
    });
    ui.bar(x + 36, y + 22, w - 36, 4, perMin / most, ITEMS[item].color);
  });
}
