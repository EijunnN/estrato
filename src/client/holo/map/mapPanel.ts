import { BIOME_NAMES, TOXIC } from "../../../shared/world/worldgen";
import { C, type HoloUI } from "../HoloUI";
import { label } from "../pages/chrome";
import type { HoloContext } from "../pages/context";
import { drawColonyPanel } from "./colony/colonyPanel";
import { LAYERS } from "./MapSource";
import { NET_COLORS, ORE_COLORS, TONES } from "./mapLayers";

const X = 952;
const RIGHT = 1248;

/** Map colors of the biomes (as MapTiles draws them, mid height). */
const BIOME_COLORS = { meadow: "#2e5a50", arid: "#9c7440", tundra: "#9eb0be", toxic: "#4a5a1c" } as const;

/**
 * The map's side panel: CAPAS (legend, layer switches, what lies under the cursor) or COLONIA (power and production
 * over the whole colony), and CENTRAR (on you, following) beside VER COLONIA (everything the team built at a glance).
 */
export function drawMapPanel(c: HoloContext) {
  const { ui, map } = c;
  for (const [i, id, name] of [
    [0, "layers", "CAPAS"],
    [1, "colony", "COLONIA"],
  ] as const) {
    const x = X + i * 150;
    const on = map.panel === id;
    const hot = ui.region(`map:panel:${id}`, x, 96, 146, 34);
    ui.fill(x, 96, 146, 34, on ? "rgba(79,224,255,0.22)" : hot ? "rgba(79,224,255,0.1)" : "rgba(79,224,255,0.03)");
    ui.stroke(x, 96, 146, 34, on ? C.cyan : C.faint, on ? 2 : 1);
    ui.text(name, x + 73, 114, { size: 15, bold: true, align: "center", color: on ? C.text : C.dim });
  }
  if (map.panel === "colony") drawColonyPanel(c, X, RIGHT, 152);
  else layers(c);
  const half = (RIGHT - X - 8) / 2;
  ui.button("map:center", map.follow ? "CENTRADO" : "CENTRAR", X, 616, half, 44, !map.follow, C.cyan, 17);
  ui.button("map:colony", "VER COLONIA", X + half + 8, 616, half, 44, map.hasColony(), C.ok, 17);
}

function layers(c: HoloContext) {
  const { ui, map } = c;
  legend(ui);
  label(ui, "CAPAS", X, 376);
  LAYERS.forEach(([id, name], i) => {
    const x = X + (i % 2) * 150;
    const y = 398 + Math.floor(i / 2) * 40;
    const on = map.layers[id];
    const hot = ui.region(`map:layer:${id}`, x, y, 142, 34);
    ui.fill(x, y, 142, 34, on ? "rgba(79,224,255,0.2)" : hot ? "rgba(79,224,255,0.1)" : "rgba(79,224,255,0.03)");
    ui.stroke(x, y, 142, 34, on ? C.cyan : C.faint, 1);
    ui.text(`${on ? "■" : "□"} ${name}`, x + 10, y + 18, { size: 13, bold: true, color: on ? C.text : C.dim });
  });
  label(ui, "CURSOR", X, 494);
  if (map.cursor) {
    const w = map.view.toWorld(map.cursor.x, map.cursor.y);
    const dist = Math.hypot(w.x - c.player.x, w.y - c.player.z);
    const toxic = map.world.toxicity(w.x, w.y) > TOXIC.THRESHOLD;
    const biome = map.world.biome.at(w.x, w.y);
    ui.text(`X ${w.x.toFixed(0)}   Z ${w.y.toFixed(0)}`, X, 520, { size: 18, bold: true });
    ui.text(`a ${dist < 1000 ? `${dist.toFixed(0)} m` : `${(dist / 1000).toFixed(2)} km`} de ti`, RIGHT, 520, {
      size: 15,
      align: "right",
      color: C.dim,
    });
    ui.text(toxic ? "⚠ ZONA TÓXICA" : "AIRE LIMPIO", X, 546, { size: 15, bold: true, color: toxic ? C.bad : C.ok });
    ui.swatch(RIGHT - 12, 540, 12, BIOME_COLORS[biome]);
    ui.text(BIOME_NAMES[biome].toUpperCase(), RIGHT - 22, 546, { size: 15, bold: true, align: "right" });
  } else ui.text("Pasa el cursor por el mapa", X, 530, { size: 15, color: C.dim });
  ui.text(`Ancho ${map.view.width.toFixed(0)} m · ${map.discovery.size} yacimientos conocidos`, X, 588, {
    size: 13,
    color: C.dim,
  });
}

function legend(ui: HoloUI) {
  label(ui, "LEYENDA", X, 146);
  const rows: Array<[string, string, "line" | "dash" | "ore" | "dot" | "gas" | "land"]> = [
    ...(
      [
        ["Pradera", BIOME_COLORS.meadow],
        ["Desierto árido", BIOME_COLORS.arid],
        ["Tundra", BIOME_COLORS.tundra],
        ["Páramo tóxico", BIOME_COLORS.toxic],
      ] as const
    ).map(([n, col]) => [n, col, "land"] as [string, string, "land"]),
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
    const y = 172 + Math.floor(i / 2) * 20;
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
    } else if (kind === "land") {
      ui.swatch(x + 4, y - 7, 14, color);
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
