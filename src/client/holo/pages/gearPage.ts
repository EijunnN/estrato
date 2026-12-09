import { ITEMS } from "../../../shared/data/items";
import { C } from "../HoloUI";
import { label } from "./chrome";
import type { HoloContext, Page } from "./context";

const SLOTS: Array<[string, string, string]> = [
  ["HERRAMIENTA", "Pico de geólogo", "Extrae mena de los yacimientos y tala árboles."],
  ["MUÑECA", "Computadora R·I·G", "Fabricación, inventario y proyector holográfico; brújula en la pantalla."],
  ["ESPALDA", "Mochila de celdas", "Alimenta el traje, el proyector y el escáner."],
];

const KEYS: Array<[string, string]> = [
  ["WASD", "Moverse"],
  ["ESPACIO", "Saltar"],
  ["SHIFT", "Correr"],
  ["CTRL / C", "Agacharse"],
  ["CLIC", "Picar mena · talar árboles"],
  ["E", "Recoger · abrir máquina"],
  ["Q", "Computadora de muñeca"],
  ["M", "Mapa táctico"],
  ["K", "Tecnologías (investigación)"],
  ["V", "Escanear yacimientos (mantén: cambiar mineral)"],
  ["CLIC + CLIC", "Tender cable, cinta o tubería (desde Q)"],
  ["R / RUEDA · X", "Girar al construir · mantén X: desmontar pieza"],
  ["T", "Marcar un punto para todos"],
  ["F", "Inspeccionar herramienta"],
  ["H / 1", "Guardar herramienta"],
  ["TAB", "Jugadores"],
];

const FACE_Y = 240;
const SLOT_H = 78;

/** Equipo: the suit and its slots (the face slot takes a respirator), where the player is, and the controls. */
export const gearPage: Page = {
  draw(c) {
    suit(c);
    controls(c);
  },
  click(id, c) {
    if (id === "unequip" && c.gear.face) return { t: "unequip", slot: "face" };
    if (id === "equip" && (c.inventory.respirator ?? 0) > 0) return { t: "equip", item: "respirator" };
    return null;
  },
};

function suit(c: HoloContext) {
  const { ui, player, health } = c;
  const hue = `hsl(${player.hue} 90% 64%)`;
  label(ui, "TRAJE", 36, 110);
  ui.fill(32, 134, 600, 92, "rgba(79,224,255,0.06)");
  ui.fill(32, 134, 6, 92, hue);
  ui.text(player.name.toUpperCase(), 56, 164, { size: 30, bold: true, color: hue });
  const air = health.filtered ? "AIRE TÓXICO · FILTRADO" : health.toxic ? "¡AIRE TÓXICO!" : "AIRE LIMPIO";
  const airColor = health.toxic && !health.filtered ? C.bad : health.filtered ? C.ok : C.dim;
  ui.text(`PROSPECTOR · ${air}`, 56, 200, { size: 15, bold: health.toxic, color: airColor });
  ui.text("SALUD", 612, 160, { size: 13, align: "right", color: C.dim });
  const hpColor = health.hp < 35 ? C.bad : health.hp < 100 ? C.amber : C.ok;
  ui.text(`${health.hp} / 100`, 612, 192, { size: 20, bold: true, align: "right", color: hpColor });
  ui.bar(462, 206, 150, 4, health.hp / 100, hpColor);
  faceSlot(c);
  SLOTS.forEach(([slot, name, desc], i) => {
    const y = FACE_Y + (i + 1) * (SLOT_H + 6);
    ui.stroke(32, y, 600, SLOT_H, C.faint, 1);
    ui.brackets(32, y, 600, SLOT_H, C.cyan, 10, 1.5);
    ui.text(slot, 52, y + 20, { size: 12, bold: true, color: C.cyan });
    ui.text(name, 52, y + 44, { size: 20, bold: true });
    ui.text(desc, 52, y + 66, { size: 14, color: C.dim });
  });
  label(ui, "POSICIÓN", 36, 596);
  const deg = Math.round(((((-player.yaw * 180) / Math.PI) % 360) + 360) % 360);
  const dirs = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"];
  const pos = `X ${player.x.toFixed(0)}   Z ${player.z.toFixed(0)}   RUMBO ${deg}° ${dirs[Math.round(deg / 45) % 8]}`;
  ui.text(pos, 36, 634, { size: 20, bold: true });
  ui.text(`SALA ${player.room.toUpperCase()} · ${player.players} EN LÍNEA`, 36, 660, { size: 14, color: C.dim });
}

/** ROSTRO / RESPIRADOR: what is worn, and the button to put one on or take it off. */
function faceSlot({ ui, gear, inventory, time }: HoloContext) {
  const y = FACE_Y;
  const worn = gear.face;
  const spare = inventory.respirator ?? 0;
  const color = worn ? ITEMS[worn].color : C.cyan;
  ui.fill(32, y, 600, SLOT_H, worn ? "rgba(109,255,176,0.08)" : "rgba(79,224,255,0.03)");
  ui.stroke(32, y, 600, SLOT_H, worn ? color : C.faint, worn ? 1.5 : 1);
  ui.brackets(32, y, 600, SLOT_H, color, 10, 1.5);
  ui.text("ROSTRO / RESPIRADOR", 52, y + 20, { size: 12, bold: true, color });
  if (worn || spare > 0) ui.itemIcon(worn ?? "respirator", 334, y + 12, 54);
  const name = worn ? ITEMS[worn].name : "— vacío —";
  const desc = worn
    ? `${Math.sin(time * 4) > -0.7 ? "●" : "○"} Filtro activo · protección total`
    : spare > 0
      ? `${spare} en el inventario · listo`
      : "Fabrícalo en FABRICAR › EQUIPO";
  ui.text(name, 52, y + 44, { size: 20, bold: true, color: worn ? C.text : C.dim });
  ui.text(desc, 52, y + 66, { size: 14, color: worn ? C.ok : C.dim });
  if (worn) ui.button("unequip", "DESEQUIPAR", 410, y + 18, 206, 44, true);
  else ui.button("equip", spare > 0 ? "EQUIPAR" : "SIN RESPIRADOR", 410, y + 18, 206, 44, spare > 0);
}

function controls({ ui }: HoloContext) {
  label(ui, "CONTROLES", 676, 110);
  KEYS.forEach(([key, what], i) => {
    const y = 130 + i * 33;
    ui.fill(672, y, 576, 29, i % 2 ? "rgba(79,224,255,0.03)" : "rgba(79,224,255,0.07)");
    ui.stroke(684, y + 4, 136, 21, C.dim, 1);
    ui.text(key, 752, y + 15, { size: 13, bold: true, align: "center" });
    ui.text(what, 836, y + 15, { size: 16 });
  });
}
