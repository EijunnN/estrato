import { ITEMS, type ItemId } from "../../../shared/data/items";
import { MACHINE_FOR_ITEM, MACHINES } from "../../../shared/data/machines";
import { CABLE } from "../../../shared/rules/wiring";
import { C } from "../HoloUI";
import { drawPreviewFrame, label } from "./chrome";
import type { HoloContext, Page } from "./context";

const IDS = Object.keys(ITEMS) as ItemId[];
const MAX_FUEL = Math.max(...IDS.map((id) => ITEMS[id].fuelMJ ?? 0));

/** Inventario: every item as a slot (empty ones dimmed) and the selected item's card. */
export const inventoryPage: Page = {
  draw(c) {
    grid(c);
    card(c);
  },
  click(id, c) {
    if (id.startsWith("item:")) c.sel.item = id.slice(5) as ItemId;
    if (id === "place" && (c.inventory[c.sel.item] ?? 0) > 0) return { t: "place", item: c.sel.item };
    if (id === "wire" && (c.inventory.cable ?? 0) > 0) return { t: "wire", from: null };
    return null;
  },
};

function grid({ ui, sel, inventory }: HoloContext) {
  const total = IDS.reduce((n, id) => n + (inventory[id] ?? 0), 0);
  label(ui, `CARGA · ${total} OBJETOS`, 36, 110);
  IDS.forEach((id, i) => {
    const x = 32 + (i % 4) * 150;
    const y = 136 + Math.floor(i / 4) * 150;
    const def = ITEMS[id];
    const n = inventory[id] ?? 0;
    const active = sel.item === id;
    const hot = ui.region(`item:${id}`, x, y, 138, 138);
    ui.fill(x, y, 138, 138, active ? "rgba(79,224,255,0.2)" : hot ? "rgba(79,224,255,0.1)" : "rgba(79,224,255,0.04)");
    ui.stroke(x, y, 138, 138, active ? C.cyan : C.faint, active ? 2 : 1);
    if (active) ui.brackets(x - 4, y - 4, 146, 146, C.cyan, 12, 2);
    ui.itemIcon(id, x + 12, y + 14, 56, n <= 0);
    ui.text(def.kind === "machine" ? "KIT" : def.kind === "part" ? "PIEZA" : "MAT", x + 124, y + 22, {
      size: 12,
      bold: true,
      align: "right",
      color: C.dim,
    });
    ui.text(String(n), x + 124, y + 86, { size: 34, bold: true, align: "right", color: n > 0 ? C.text : C.dim });
    ui.text(def.short, x + 14, y + 118, { size: 16, color: n > 0 ? C.text : C.dim });
    ui.bar(x + 14, y + 130, 110, 3, n / def.stackSize, def.color);
  });
}

function card({ ui, sel, inventory }: HoloContext) {
  const def = ITEMS[sel.item];
  const n = inventory[sel.item] ?? 0;
  drawPreviewFrame(ui, `${n} / ${def.stackSize}`);
  const x = 922;
  ui.text(def.name.toUpperCase(), x, 122, { size: 26, bold: true });
  ui.text(def.kind === "machine" ? "KIT DE MÁQUINA" : def.kind === "part" ? "PIEZA" : "MATERIAL", x, 150, {
    size: 13,
    bold: true,
    color: C.cyan,
  });
  let y = ui.wrap(def.description, x, 182, 320, 23, { size: 16 });
  const rows: Array<[string, string]> = [
    ["En el inventario", String(n)],
    ["Pila máxima", String(def.stackSize)],
  ];
  const type = MACHINE_FOR_ITEM[sel.item];
  if (type) rows.push(["Huella", `${(MACHINES[type].radius * 2).toFixed(1)} m`]);
  for (const [k, v] of rows) {
    ui.text(k, x, y + 6, { size: 14, color: C.dim });
    ui.text(v, 1244, y + 6, { size: 15, bold: true, align: "right" });
    ui.fill(x, y + 20, 322, 1, C.faint);
    y += 28;
  }
  if (def.fuelMJ) {
    label(ui, "VALOR COMO COMBUSTIBLE", 656, 404);
    IDS.filter((id) => ITEMS[id].fuelMJ).forEach((id, i) => {
      const fy = 436 + i * 40;
      const mj = ITEMS[id].fuelMJ ?? 0;
      ui.text(ITEMS[id].short, 658, fy + 8, { size: 17, color: id === sel.item ? C.text : C.dim });
      ui.bar(780, fy + 2, 330, 12, mj / MAX_FUEL, id === sel.item ? C.amber : "rgba(255,192,74,0.35)");
      ui.text(`${mj} MJ`, 1244, fy + 8, { size: 17, bold: true, align: "right" });
    });
    const secs = Math.round((def.fuelMJ * 1000) / MACHINES.extractor.drawKW);
    ui.text(`1 unidad mantiene un extractor ${secs} s · ${n} unidades ≈ ${Math.round((secs * n) / 60)} min`, 658, 540, {
      size: 15,
      color: C.dim,
    });
  } else if (type) {
    label(ui, "DESPLIEGUE", 656, 404);
    ui.wrap(
      type === "extractor"
        ? "Se ancla sobre un yacimiento libre. Conéctalo con cable a un poste o a un generador."
        : type === "pole"
          ? "Colócalo desde aquí o, más cómodo, con clic en el suelo mientras tiendes cable."
          : "Cárgalo con ramas o troncos y tiende cable hasta tus máquinas o postes.",
      658,
      440,
      580,
      26,
      { size: 17 },
    );
    ui.button("place", n > 0 ? "COLOCAR" : "SIN KITS", 656, 530, 300, 52, n > 0);
  } else if (sel.item === "cable") {
    label(ui, "TENDIDO", 656, 404);
    ui.wrap(
      `Clic en un generador y luego en la máquina a alimentar. Cada rollo cubre ${CABLE.METERS_PER_ITEM} m; un tramo llega hasta ${CABLE.MAX_SPAN} m. Quitar el cable te devuelve los rollos.`,
      658,
      440,
      580,
      26,
      { size: 17 },
    );
    ui.button("wire", n > 0 ? "TENDER CABLE" : "SIN CABLE", 656, 530, 300, 52, n > 0);
  }
}
