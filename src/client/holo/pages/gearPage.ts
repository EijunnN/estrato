import { type GearSlot, ITEMS, type ItemId } from "../../../shared/data/items";
import { C } from "../HoloUI";
import { label } from "./chrome";
import type { HoloContext, Page } from "./context";

const SLOTS: Array<[string, string, string]> = [
  ["HERRAMIENTA", "Pico de geólogo", "Extrae mena de los yacimientos y tala árboles."],
  ["MUÑECA", "Computadora R·I·G", "Fabricación, inventario y proyector holográfico; brújula en la pantalla."],
];
/** The slots that take gear: [slot, title, the item it takes, what it does while worn]. */
const WEAR: Array<[GearSlot, string, ItemId, string]> = [
  ["face", "ROSTRO / RESPIRADOR", "respirator", "Filtro activo · protección total"],
  ["back", "ESPALDA / JETPACK · ARNÉS", "jetpack", "Propulsor listo · ESPACIO en el aire"],
  ["hands", "MANOS / TIROLINA", "zipline", "Polea lista · F junto a un cable"],
];

const KEYS: Array<[string, string]> = [
  ["WASD", "Moverse"],
  ["ESPACIO", "Saltar · en el aire con jetpack: volar"],
  ["SHIFT", "Correr"],
  ["CTRL / C", "Agacharse"],
  ["CLIC", "Picar mena · talar árboles"],
  ["E", "Recoger · abrir máquina"],
  ["E EN CINTA", "Recoger objeto (el más cercano a la mira)"],
  ["Q", "Computadora de muñeca"],
  ["M · P", "Mapa · Pin en cursor · ← → color · Supr eliminar"],
  ["ALT + 1–8", "Fijar / soltar ítem de mano, Inventario o buscador"],
  ["ALT + RUEDA", "Alternar barras rápidas 1 / 2 / 3"],
  ["N · TAB", "Buscar y calcular · Tab cerrar · ↵ abrir ficha"],
  ["EN BÚSQUEDA", "Mayús ↵ receta · Alt ↵ fabricar ×1 · Ctrl ↵ construir"],
  ["U / SHIFT + U", "AURA · Repetir consejo / cambiar asistencia"],
  ["J / ALT+J", "Proyecto Horizonte / Vaciar tareas"],
  ["K / O", "Tecnologías / Control orbital (Fase 8)"],
  ["G / B", "Guía táctica / Planos de fábrica"],
  ["V", "Escanear yacimientos (mantén: cambiar mineral)"],
  ["CLIC + CLIC", "Tender cable, cinta o tubería (desde Q)"],
  ["CLIC CENTRAL", "Cuentagotas: construir otro de lo apuntado"],
  ["SHIFT+C / V", "Copiar / pegar config. de la máquina apuntada"],
  ["R / RUEDA · X", "Girar al construir · mantén X: desmontar pieza"],
  ["H (CONSTRUYENDO)", "Bloquear y mover con flechas · Shift paso fino"],
  ["E (CONSTRUYENDO)", "Cambiar variante disponible"],
  ["CLIC DER. / X", "Mantén para desmontar · X lote · Ctrl barrer · F filtro"],
  ["Z (EN ESTRUCTURAS)", "Modo Fila (Zoop)"],
  ["T", "Marcar un punto para todos"],
  ["T (TENDIENDO)", "Trazado 90°: cinta o tubería recta / curva"],
  ["F", "Inspeccionar herramienta"],
  ["F (TIROLINA)", "Engancharse a un cable · F o ESPACIO: soltarse"],
  ["L", "Linterna del traje"],
  ["H / 1", "Guardar herramienta"],
  ["TAB", "Jugadores"],
  ["ENTER", "Chat del equipo · /pos comparte tu posición"],
];

const FACE_Y = 240;
const SLOT_H = 64;

/** Equipo: the suit and its slots (respirator, jetpack, zipline), where the player is, and the controls. */
export const gearPage: Page = {
  draw(c) {
    suit(c);
    controls(c);
  },
  click(id, c) {
    const wear = WEAR.find(([slot]) => id === `equip:${slot}` || id === `unequip:${slot}`);
    if (!wear) return null;
    const [slot] = wear;
    const item = offered(c, wear);
    if (id.startsWith("unequip") && c.gear[slot]) return { t: "unequip", slot };
    if (id.startsWith("equip") && (c.inventory[item] ?? 0) > 0) return { t: "equip", item };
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
  WEAR.forEach((w, i) => {
    gearSlot(c, w, FACE_Y + i * (SLOT_H + 4));
  });
  SLOTS.forEach(([slot, name, desc], i) => {
    const y = FACE_Y + (i + WEAR.length) * (SLOT_H + 4);
    ui.stroke(32, y, 600, SLOT_H, C.faint, 1);
    ui.brackets(32, y, 600, SLOT_H, C.cyan, 10, 1.5);
    ui.text(slot, 52, y + 15, { size: 12, bold: true, color: C.cyan });
    ui.text(name, 52, y + 36, { size: 19, bold: true });
    ui.text(desc, 52, y + 55, { size: 13, color: C.dim });
  });
  label(ui, "POSICIÓN", 36, 596);
  const deg = Math.round(((((-player.yaw * 180) / Math.PI) % 360) + 360) % 360);
  const dirs = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"];
  const pos = `X ${player.x.toFixed(0)}   Z ${player.z.toFixed(0)}   RUMBO ${deg}° ${dirs[Math.round(deg / 45) % 8]}`;
  ui.text(pos, 36, 634, { size: 20, bold: true });
  ui.text(`SALA ${player.room.toUpperCase()} · ${player.players} EN LÍNEA`, 36, 660, { size: 14, color: C.dim });
}

/** What a slot would put on: its own item, or on the back the gravity harness when that is what the player carries. */
const offered = ({ inventory }: Pick<HoloContext, "inventory">, [slot, , item]: (typeof WEAR)[number]): ItemId =>
  slot === "back" && !inventory.jetpack && (inventory.hoverpack ?? 0) > 0 ? "hoverpack" : item;

/** A slot that takes gear: what is worn, and the button to put one on or take it off. */
function gearSlot({ ui, gear, inventory, time }: HoloContext, wear: (typeof WEAR)[number], y: number) {
  const [slot, title, , text] = wear;
  const item = offered({ inventory }, wear);
  const worn = gear[slot];
  const active = worn === "hoverpack" ? "Arnés listo · ESPACIO en el aire: flotar · C bajar" : text;
  const spare = inventory[item] ?? 0;
  const color = worn ? ITEMS[worn].color : C.cyan;
  ui.fill(32, y, 600, SLOT_H, worn ? "rgba(109,255,176,0.08)" : "rgba(79,224,255,0.03)");
  ui.stroke(32, y, 600, SLOT_H, worn ? color : C.faint, worn ? 1.5 : 1);
  ui.brackets(32, y, 600, SLOT_H, color, 10, 1.5);
  ui.text(title, 52, y + 15, { size: 12, bold: true, color });
  if (worn || spare > 0) ui.itemIcon(worn ?? item, 344, y + 8, 48);
  const name = worn ? ITEMS[worn].name : "— vacío —";
  const desc = worn
    ? `${Math.sin(time * 4) > -0.7 ? "●" : "○"} ${active}`
    : spare > 0
      ? `${spare} en el inventario · listo`
      : "Fabrícalo en FABRICAR › EQUIPO";
  ui.text(name, 52, y + 36, { size: 19, bold: true, color: worn ? C.text : C.dim });
  ui.text(desc, 52, y + 55, { size: 13, color: worn ? C.ok : C.dim });
  if (worn) ui.button(`unequip:${slot}`, "DESEQUIPAR", 410, y + 14, 206, 36, true);
  else
    ui.button(
      `equip:${slot}`,
      spare > 0 ? "EQUIPAR" : `SIN ${ITEMS[item].short.toUpperCase()}`,
      410,
      y + 14,
      206,
      36,
      spare > 0,
    );
}

function controls({ ui }: HoloContext) {
  label(ui, "CONTROLES", 676, 110);
  KEYS.forEach(([key, what], i) => {
    const y = 121 + i * 16.5;
    ui.fill(672, y, 576, 16, i % 2 ? "rgba(79,224,255,0.03)" : "rgba(79,224,255,0.07)");
    ui.stroke(684, y + 2, 136, 15, C.dim, 1);
    ui.text(key, 752, y + 10, { size: 11, bold: true, align: "center", maxW: 132 });
    ui.text(what, 836, y + 10, { size: 14, maxW: 410 });
  });
}
