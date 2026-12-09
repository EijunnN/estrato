import { TOXIC } from "../../../shared/world/worldgen";
import { C, type HoloUI } from "../HoloUI";
import { label } from "../pages/chrome";
import type { HoloContext } from "../pages/context";
import { LAYERS } from "./MapSource";
import { NET_COLORS, ORE_COLORS, TONES } from "./mapLayers";

const X = 952;
const RIGHT = 1248;

/** The map's side panel: legend, layer switches, what lies under the cursor, and CENTRAR. */
export function drawMapPanel(c: HoloContext) {
  const { ui, map } = c;
  legend(ui);
  label(ui, "CAPAS", X, 330);
  LAYERS.forEach(([id, name], i) => {
    const x = X + (i % 2) * 150;
    const y = 352 + Math.floor(i / 2) * 42;
    const on = map.layers[id];
    const hot = ui.region(`map:layer:${id}`, x, y, 142, 34);
    ui.fill(x, y, 142, 34, on ? "rgba(79,224,255,0.2)" : hot ? "rgba(79,224,255,0.1)" : "rgba(79,224,255,0.03)");
    ui.stroke(x, y, 142, 34, on ? C.cyan : C.faint, 1);
    ui.text(`${on ? "■" : "□"} ${name}`, x + 10, y + 18, { size: 13, bold: true, color: on ? C.text : C.dim });
  });
  label(ui, "CURSOR", X, 460);
  if (map.cursor) {
    const w = map.view.toWorld(map.cursor.x, map.cursor.y);
    const dist = Math.hypot(w.x - c.player.x, w.y - c.player.z);
    const toxic = map.world.toxicity(w.x, w.y) > TOXIC.THRESHOLD;
    ui.text(`X ${w.x.toFixed(0)}   Z ${w.y.toFixed(0)}`, X, 488, { size: 18, bold: true });
    ui.text(`a ${dist < 1000 ? `${dist.toFixed(0)} m` : `${(dist / 1000).toFixed(2)} km`} de ti`, RIGHT, 488, {
      size: 15,
      align: "right",
      color: C.dim,
    });
    ui.text(toxic ? "⚠ ZONA TÓXICA" : "AIRE LIMPIO", X, 514, { size: 15, bold: true, color: toxic ? C.bad : C.ok });
  } else ui.text("Pasa el cursor por el mapa", X, 496, { size: 15, color: C.dim });
  ui.text(`Ancho ${map.view.width.toFixed(0)} m · ${map.discovery.size} yacimientos conocidos`, X, 546, {
    size: 13,
    color: C.dim,
  });
  ui.button("map:center", map.follow ? "CENTRADO" : "CENTRAR", X, 584, RIGHT - X, 48, !map.follow);
}

function legend(ui: HoloUI) {
  label(ui, "LEYENDA", X, 110);
  const rows: Array<[string, string, "line" | "dash" | "ore" | "dot" | "gas"]> = [
    ["Cable", NET_COLORS.cable, "dash"],
    ["Cinta", NET_COLORS.belt, "line"],
    ["Tubería · agua", NET_COLORS.water, "line"],
    ["Tubería · gas", NET_COLORS.gas, "line"],
    ["Vía férrea", "#d8c28e", "line"],
    ["Gas tóxico", "#a0ff2e", "gas"],
    ["Ferrita", ORE_COLORS.ferrite, "ore"],
    ["Carbón", ORE_COLORS.coal, "ore"],
    ["Cobre", ORE_COLORS.copper, "ore"],
    ["Titanio", ORE_COLORS.titanium, "ore"],
    ["Uranio", ORE_COLORS.uranium, "ore"],
    ["Trabajando", TONES.ok, "dot"],
    ["En espera", TONES.idle, "dot"],
    ["Sin energía", TONES.bad, "dot"],
    ["Pasiva", TONES.passive, "dot"],
    ["Nexo", TONES.research, "dot"],
  ];
  const g = ui.ctx;
  rows.forEach(([name, color, kind], i) => {
    const x = X + (i % 2) * 150;
    const y = 138 + Math.floor(i / 2) * 22;
    g.fillStyle = color;
    g.strokeStyle = color;
    if (kind === "line" || kind === "dash") {
      g.lineWidth = kind === "dash" ? 1.5 : 3;
      g.setLineDash(kind === "dash" ? [5, 3] : []);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 22, y);
      g.stroke();
      g.setLineDash([]);
    } else if (kind === "ore") {
      g.beginPath();
      g.moveTo(x + 11, y - 8);
      g.lineTo(x + 17, y);
      g.lineTo(x + 11, y + 8);
      g.lineTo(x + 5, y);
      g.closePath();
      g.fill();
      g.strokeStyle = "#d8e0e8";
      g.lineWidth = 1;
      g.stroke();
    } else if (kind === "gas") {
      g.globalAlpha = 0.55;
      g.fillRect(x, y - 8, 22, 16);
      g.globalAlpha = 1;
    } else {
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x + 11, y, 6, 0, Math.PI * 2);
      g.stroke();
    }
    ui.text(name, x + 32, y + 1, { size: 14, color: C.text });
  });
}
