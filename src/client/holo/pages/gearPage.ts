import { C } from "../HoloUI";
import { label } from "./chrome";
import type { HoloContext, Page } from "./context";

const SLOTS: Array<[string, string, string]> = [
  ["HERRAMIENTA", "Pico de geólogo", "Extrae mena de los yacimientos de ferrita. Pronto también tala árboles."],
  [
    "MUÑECA",
    "Computadora R·I·G",
    "Fabricación, inventario y proyector holográfico. Brújula y posición en la pantalla.",
  ],
  ["ESPALDA", "Mochila de celdas", "Alimenta el traje y el proyector."],
];

const KEYS: Array<[string, string]> = [
  ["WASD", "Moverse"],
  ["ESPACIO", "Saltar"],
  ["SHIFT", "Correr"],
  ["CTRL / C", "Agacharse"],
  ["CLIC", "Picar mena · talar árboles"],
  ["E", "Recoger · abrir máquina"],
  ["Q", "Computadora de muñeca"],
  ["R / RUEDA", "Girar al construir"],
  ["T", "Marcar un punto para todos"],
  ["F", "Inspeccionar herramienta"],
  ["H / 1", "Guardar herramienta"],
  ["TAB", "Jugadores"],
];

/** Equipo: what the suit carries, where the player is, and the controls. */
export const gearPage: Page = {
  draw(c) {
    suit(c);
    controls(c);
  },
  click: () => null,
};

function suit({ ui, player, time }: HoloContext) {
  const hue = `hsl(${player.hue} 90% 64%)`;
  label(ui, "TRAJE", 36, 110);
  ui.fill(32, 134, 600, 92, "rgba(79,224,255,0.06)");
  ui.fill(32, 134, 6, 92, hue);
  ui.text(player.name.toUpperCase(), 56, 164, { size: 30, bold: true, color: hue });
  ui.text("PROSPECTOR · TRAJE R-7", 56, 200, { size: 15, color: C.dim });
  ui.text("SISTEMAS", 612, 164, { size: 13, align: "right", color: C.dim });
  ui.text(Math.sin(time * 3) > -0.6 ? "● EN LÍNEA" : "○ EN LÍNEA", 612, 196, {
    size: 17,
    bold: true,
    align: "right",
    color: C.ok,
  });
  SLOTS.forEach(([slot, name, desc], i) => {
    const y = 246 + i * 108;
    ui.stroke(32, y, 600, 96, C.faint, 1);
    ui.brackets(32, y, 600, 96, C.cyan, 10, 1.5);
    ui.text(slot, 52, y + 22, { size: 12, bold: true, color: C.cyan });
    ui.text(name, 52, y + 48, { size: 21, bold: true });
    ui.wrap(desc, 52, y + 74, 560, 20, { size: 14, color: C.dim });
  });
  label(ui, "POSICIÓN", 36, 586);
  const deg = Math.round(((((-player.yaw * 180) / Math.PI) % 360) + 360) % 360);
  const dirs = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"];
  const pos = `X ${player.x.toFixed(0)}   Z ${player.z.toFixed(0)}   RUMBO ${deg}° ${dirs[Math.round(deg / 45) % 8]}`;
  ui.text(pos, 36, 628, { size: 20, bold: true });
  ui.text(`SALA ${player.room.toUpperCase()} · ${player.players} EN LÍNEA`, 36, 656, { size: 14, color: C.dim });
}

function controls({ ui }: HoloContext) {
  label(ui, "CONTROLES", 676, 110);
  KEYS.forEach(([key, what], i) => {
    const y = 136 + i * 41;
    ui.fill(672, y, 576, 35, i % 2 ? "rgba(79,224,255,0.03)" : "rgba(79,224,255,0.07)");
    ui.stroke(686, y + 5, 120, 25, C.dim, 1);
    ui.text(key, 746, y + 18, { size: 14, bold: true, align: "center" });
    ui.text(what, 826, y + 18, { size: 17 });
  });
}
