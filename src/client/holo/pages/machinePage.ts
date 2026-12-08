import { ITEMS, type ItemId } from "../../../shared/data/items";
import { MACHINES } from "../../../shared/data/machines";
import type { MachineState } from "../../../shared/net/protocol";
import { C } from "../HoloUI";
import { drawPreviewFrame, label } from "./chrome";
import type { HoloContext, Page } from "./context";

const FUELS: ItemId[] = ["branches", "logs"];

/** Máquina: live status of the machine the player opened with E, and what can be done with it. */
export const machinePage: Page = {
  draw(c) {
    const m = c.sel.machine === null ? undefined : c.machineById(c.sel.machine);
    if (!m) {
      c.ui.text("La máquina ya no existe.", 40, 160, { size: 22, color: C.amber });
      return;
    }
    header(c, m);
    if (m.type === "extractor") extractor(c, m);
    else generator(c, m);
    drawPreviewFrame(c.ui, `#${m.id}`);
    c.ui.wrap(ITEMS[MACHINES[m.type].item].description, 922, 130, 320, 24, { size: 16 });
    c.ui.button("op:dismantle", "DESMONTAR", 922, 330, 322, 46, true, C.bad);
    c.ui.text("Devuelve el kit y todo lo que tenga dentro.", 922, 392, { size: 13, color: C.dim });
  },
  click(id, c) {
    const m = c.sel.machine;
    if (m === null || !id.startsWith("op:")) return null;
    const [, op, item] = id.split(":");
    if (op === "take" || op === "dismantle") return { t: "machine", id: m, op };
    if (op === "fuel" && (c.inventory[item as ItemId] ?? 0) > 0)
      return { t: "machine", id: m, op, item: item as ItemId };
    return null;
  },
};

function status(m: MachineState): [string, string] {
  if (m.type === "generator") {
    if (m.working) return ["GENERANDO", C.ok];
    return m.powered ? ["EN ESPERA · SIN CONSUMO", C.amber] : ["SIN COMBUSTIBLE", C.bad];
  }
  if (m.working) return ["EXTRAYENDO", C.ok];
  if (!m.powered) return [m.link === null ? "SIN GENERADOR CERCA" : "SIN ENERGÍA", C.bad];
  return ["ALMACÉN LLENO", C.amber];
}

function header({ ui }: HoloContext, m: MachineState) {
  const [text, color] = status(m);
  ui.text(MACHINES[m.type].name.toUpperCase(), 36, 124, { size: 30, bold: true });
  ui.fill(36, 146, 8, 8, `hsl(${m.hue} 90% 60%)`);
  ui.text(`UNIDAD #${m.id}`, 52, 151, { size: 13, color: C.dim });
  ui.fill(32, 168, 600, 52, "rgba(79,224,255,0.06)");
  ui.fill(32, 168, 6, 52, color);
  ui.text(text, 56, 195, { size: 24, bold: true, color });
}

function extractor(c: HoloContext, m: MachineState) {
  const { ui } = c;
  const def = MACHINES.extractor;
  const n = Math.floor(m.stored);
  label(ui, "ALMACÉN INTERNO", 36, 250);
  ui.bar(36, 278, 596, 26, m.stored / def.capacity, n >= def.capacity ? C.amber : ITEMS.ferrite_ore.color);
  ui.text(`${n} / ${def.capacity}  ${ITEMS.ferrite_ore.name}`, 36, 326, { size: 20, bold: true });
  ui.text(m.working ? `${def.rate * 60} u/min` : "0 u/min", 632, 326, { size: 18, align: "right", color: C.dim });
  label(ui, "ENERGÍA", 36, 374);
  const gen = m.link === null ? undefined : c.machineById(m.link);
  const line = gen
    ? `Generador #${gen.id} · ${Math.hypot(gen.x - m.x, gen.z - m.z).toFixed(0)} m · ${def.drawKW} kW`
    : "Ningún generador a menos de 16 m. Coloca uno cerca.";
  ui.text(line, 36, 408, { size: 18, color: gen ? C.text : C.amber });
  ui.button("op:take", n > 0 ? `RECOGER ×${n}` : "VACÍO", 36, 540, 596, 56, n > 0, C.ok);
}

function generator(c: HoloContext, m: MachineState) {
  const { ui } = c;
  const def = MACHINES.generator;
  const loaded = FUELS.reduce((s, f) => s + (m.fuel[f] ?? 0), 0);
  label(ui, `COMBUSTIBLE · ${loaded} / ${def.capacity}`, 36, 250);
  FUELS.forEach((f, i) => {
    const y = 278 + i * 40;
    ui.swatch(36, y, 22, ITEMS[f].color);
    ui.text(ITEMS[f].short, 72, y + 11, { size: 18 });
    ui.bar(190, y + 5, 340, 12, (m.fuel[f] ?? 0) / def.capacity, ITEMS[f].color);
    ui.text(String(m.fuel[f] ?? 0), 632, y + 11, { size: 18, bold: true, align: "right" });
  });
  const totalMJ = m.burn + FUELS.reduce((s, f) => s + (m.fuel[f] ?? 0) * (ITEMS[f].fuelMJ ?? 0), 0);
  const kw = m.load * def.outputKW;
  const fed = [...c.machines()].filter((o) => o.link === m.id).length;
  const autonomy = kw > 0 ? `${Math.round((totalMJ * 1000) / kw / 60)} min` : "—";
  const rows: Array<[string, string]> = [
    ["Carga", `${Math.round(m.load * 100)} % · ${Math.round(kw)} / ${def.outputKW} kW`],
    ["Alimenta", `${fed} extractor${fed === 1 ? "" : "es"}`],
    ["Ardiendo", `${m.burn.toFixed(0)} MJ`],
    ["Autonomía", autonomy],
  ];
  rows.forEach(([k, v], i) => {
    const y = 380 + i * 30;
    ui.text(k, 36, y, { size: 15, color: C.dim });
    ui.text(v, 632, y, { size: 16, bold: true, align: "right" });
    ui.fill(36, y + 14, 596, 1, C.faint);
  });
  FUELS.forEach((f, i) => {
    const have = c.inventory[f] ?? 0;
    const room = def.capacity - loaded;
    ui.button(
      `op:fuel:${f}`,
      `CARGAR ${ITEMS[f].short.toUpperCase()} (${have})`,
      36 + i * 306,
      540,
      290,
      56,
      have > 0 && room > 0,
      ITEMS[f].color,
    );
  });
}
