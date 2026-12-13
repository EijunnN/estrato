import { ITEMS, isItemId } from "../../shared/data/items";
import { HOVER, isHover } from "../../shared/vehicles/hover";
import { energy, entries, fuelValue, TANK, TRUNK, units } from "../../shared/vehicles/rover";
import { C } from "../holo/HoloUI";
import type { HoloAction, HoloContext } from "../holo/pages/context";
import { batch, batchAmount, batchBar, batchClick } from "../holo/pages/tools/transferBatch";

const selected = (c: HoloContext) =>
  Array.from(c.map.feeds.rovers?.() ?? []).find((r) => r.id === -(c.sel.machine ?? 0));
export function roverPanel(c: HoloContext) {
  const { ui, sel, inventory } = c,
    r = selected(c);
  if (!r) {
    ui.text("Rover retirado", 40, 160);
    return;
  }
  const hov = isHover(r),
    hold = hov ? HOVER.TRUNK : TRUNK;
  ui.text(hov ? "HOVER EXPLORER" : "ROVER 4×4", 40, 117, { size: 25, bold: true, color: C.cyan });
  batchBar(c);
  const level = hov ? r.fuelMJ / HOVER.TANK : (units(r.fuel) + (r.fuelMJ > 0 ? 1 : 0)) / (TANK + 1);
  ui.text(`${hov ? "CARGA" : "COMBUSTIBLE"}   /   ${energy(r).toFixed(1)} MJ`, 447, 118, {
    size: 18,
    bold: true,
    color: C.amber,
  });
  ui.bar(447, 141, 305, 9, level, C.amber);
  ui.button("lamps", r.lights ? "FAROS · ON" : "FAROS · OFF", 803, 109, 180, 46, true, r.lights ? C.amber : C.cyan, 16);
  ui.button("pickup", "DESMONTAR", 1000, 109, 244, 46, r.driver === null, C.bad, 17);
  sel.cargoPages ??= [0, 0];
  const pages = sel.cargoPages;
  for (const side of [0, 1]) {
    const x = side ? 662 : 40,
      inv = side ? r.trunk : inventory;
    const list = entries(inv).filter(([, n]) => n > 0);
    const last = Math.max(0, Math.ceil(list.length / 8) - 1);
    const page = Math.max(0, Math.min(last, pages[side]));
    pages[side] = page;
    ui.fill(x, 185, 578, 44, "rgba(79,224,255,.11)");
    ui.text(side ? `MALETERO COMPARTIDO    ${units(inv)} / ${hold}` : "INVENTARIO", x + 12, 207, {
      bold: true,
      size: 17,
      color: C.cyan,
    });
    if (last) {
      ui.button(`prev:${side}`, "‹", x + 436, 189, 36, 36, page > 0);
      ui.text(`${page + 1} / ${last + 1}`, x + 505, 207, { size: 14, align: "center" });
      ui.button(`next:${side}`, "›", x + 536, 189, 36, 36, page < last);
    }
    if (!list.length)
      ui.text(side ? "Sin carga · Guarda objetos desde tu inventario" : "Inventario vacío", x + 12, 267, {
        color: C.dim,
        size: 16,
      });
    list.slice(page * 8, page * 8 + 8).forEach(([item, n], i) => {
      const y = 240 + 46 * i;
      ui.itemIcon(item, x + 6, y, 36);
      ui.text(ITEMS[item].name, x + 54, y + 18, { size: 16, maxW: 211 });
      ui.text(`×${n}`, x + 317, y + 18, { size: 16, align: "right", bold: true });
      if (!side && !hov && fuelValue(item))
        ui.button(`fuel:${item}`, "REPOSTAR", x + 331, y, 112, 36, !r.speed && units(r.fuel) < TANK, C.amber, 14);
      ui.button(
        (side ? "withdraw:" : "store:") + item,
        side ? "← RETIRAR" : "GUARDAR →",
        x + 452,
        y,
        126,
        36,
        !r.speed && (!!side || units(r.trunk) < hold),
        C.cyan,
        14,
      );
    });
  }
  const fuels = `Ramas, troncos, carbón o celdas · ${units(r.fuel)} / ${TANK} en reserva`;
  ui.text(hov ? "Se recarga aparcado sobre una estación de recarga (4 MW)" : fuels, 40, 632, {
    size: 16,
    color: C.amber,
  });
  ui.button("same", "GUARDAR IGUALES", 662, 614, 276, 36, !r.speed && units(r.trunk) < hold, C.cyan, 16);
  ui.button("collect", "RECOGER TODO", 950, 614, 290, 36, !r.speed && units(r.trunk) > 0, C.ok, 16);
}
export function roverClick(c: HoloContext, key: string): HoloAction {
  const r = selected(c);
  if (!r || batchClick(key)) return null;
  const id = r.id;
  if (key === "same" || key === "collect") return { t: "rover_op", op: key, id };
  if (key === "lamps") return { t: "rover_lights", id, on: !r.lights };
  if (key === "pickup") return { t: "rover_pickup", id };
  const [op, item] = key.split(":");
  if ((op === "prev" || op === "next") && c.sel.cargoPages) c.sel.cargoPages[Number(item)] += op === "prev" ? -1 : 1;
  if (!isItemId(item) || !(op === "fuel" || op === "store" || op === "withdraw")) return null;
  const have = (op === "withdraw" ? r.trunk : c.inventory)[item] ?? 0;
  return { t: "rover_op", id, op, item, count: batchAmount(batch.mode, have) ?? have };
}
