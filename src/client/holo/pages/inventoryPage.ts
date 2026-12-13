import { type GearSlot, ITEMS, type ItemId, isItemId } from "../../../shared/data/items";
import { MACHINE_FOR_ITEM, MACHINES, type MachineType } from "../../../shared/data/machines";
import { tierOf } from "../../../shared/data/ports";
import { GRAVITY_DEPLOY } from "../../../shared/gravity/catalog";
import { SCIENCE_ITEMS } from "../../../shared/physics/catalog";
import { BELT } from "../../../shared/rules/belts";
import { PIPE } from "../../../shared/rules/pipes";
import { CABLE } from "../../../shared/rules/wiring";
import { RAIL } from "../../../shared/trains/railCurve";
import { LAY_NOTE } from "../../belts/beltPrompts";
import { inventorySummary } from "../codex/links";
import { C } from "../HoloUI";
import { drawPreviewFrame, label } from "./chrome";
import { type HoloContext, inventoryItem, kindTag, type Page } from "./context";
import { ITEM_GRID, itemGrid } from "./inventory/itemGrid";

const IDS = Object.keys(ITEMS) as ItemId[];
const DEPLOY: Record<MachineType, string> = {
  ...GRAVITY_DEPLOY,
  fusion: ITEMS.fusion.description,
  annihilator: ITEMS.annihilator.description,
  deep_drill: SCIENCE_ITEMS.deep_drill.description,
  cryostat: SCIENCE_ITEMS.cryostat.description,
  cooling_tower: SCIENCE_ITEMS.cooling_tower.description,
  accelerator: SCIENCE_ITEMS.accelerator.description,
  containment: SCIENCE_ITEMS.containment.description,
  quantum_fab: SCIENCE_ITEMS.quantum_fab.description,
  extractor: "Se ancla sobre un yacimiento libre. Conéctalo con cable a un poste o a un generador.",
  generator: "Cárgalo con ramas, troncos o carbón y tiende cable hasta tus máquinas o postes.",
  pole: "Colócalo desde aquí o, más cómodo, con clic en el suelo mientras tiendes cable.",
  smelter: "Colócala en cualquier sitio libre, conéctala con cable a la red y cárgala con mena.",
  storage: "No necesita energía. Todo el equipo puede guardar y retirar materiales.",
  support: "Se coloca solo al tender cinta: clic en el suelo para apoyar el tramo y seguir.",
  splitter: "Sin energía. Entrada atrás (ámbar), 3 salidas (cian): gíralo con R y reparte una cinta por turnos.",
  merger: "Sin energía. 3 entradas (ámbar), salida al frente (cian): gíralo con R y junta cintas por turnos.",
  smart_splitter:
    "Sin energía. Como el divisor, pero con una regla por salida: ábrelo con E para elegir qué deja pasar.",
  lift: "Sube un piso (4 m): entrada abajo, salida arriba. Pulsa F al colocarlo, o E después sin cintas, para invertirlo.",
  assembler: "Conéctalo con cable, elige su receta con E y llévale los dos ingredientes por sus bocas A y B.",
  pump: "Flota: colócala sobre agua profunda. Conéctala con cable y tiende tubería hasta tus turbinas.",
  turbine: "En tierra firme. Necesita agua por tubería y combustible (a mano o por cinta). Arráncala con un generador.",
  pipe_support: "Se coloca solo al tender tubería: clic en el suelo para apoyar el tramo y seguir o ramificar.",
  nexus: "Sin energía. Elige una investigación con K y entrégale sus materiales con E o por sus 2 cintas.",
  solar: "Al sol y con cable a la red: da hasta 120 kW gratis de día y se usa antes que cualquier generador.",
  battery: "Con cable a la red: guarda lo que sobra (paneles de día) y lo devuelve cuando falta, de noche.",
  drone_port:
    "Con cable a la red y un dron instalado (E). En ENVÍO, llévale la carga por cinta; en RECEPCIÓN, saca por cinta lo que llega.",
  train_station:
    "Con cable a la red. Une sus dos bocas de vía con raíles (VÍA en el inventario), elige CARGA o DESCARGA y una línea, y despliega un tren con E.",
  rail_pillar:
    "Se coloca solo al tender vía: clic en el suelo o el agua para apoyar el tramo y seguir; dos vías por lado hacen un desvío.",
  fluid_tank: "Sin energía. Únelo por tubería (hasta 4): guarda agua o gas, el primero que le llegue, y lo reparte.",
  gas_collector:
    "Solo dentro de una zona tóxica. Con cable a la red, capta gas: llévalo por tubería a un tanque o refinería.",
  refinery:
    "Con cable a la red y tubería de agua o gas. Elige su receta con E y llévale la mena o el carbón por su boca de entrada.",
  reactor:
    "Con agua de refrigeración por tubería y barras de combustible por cinta o a mano. Da 3 MW. Radiactivo: lleva respirador.",
  manufacturer:
    "Con cable a la red (240 kW). Elige su receta con E y llévale sus 3 ingredientes por las bocas A, B y C; la pieza sale por +X.",
  floodlight: "Con cable a la red (30 kW): alumbra una gran zona de noche. Apágala o enciéndela con E.",
  radar_tower: "Con cable a la red (120 kW): revela en el mapa (M) yacimientos y núcleos a 240 m. Se apaga con E.",
  power_tower:
    "Colócala desde aquí o, tendiendo cable desde otra torre, con clic en el suelo: entre dos torres el vano llega a 120 m.",
  logic_sensor: "Junto a un almacén, tanque o batería (o cableado a una red): ábrelo con E y elige condición y canal.",
  power_switch:
    "Entre dos sectores de la red, un cable a cada lado. E lo abre o cierra; con canal, obedece a un sensor.",
  sign_panel: "En cualquier sitio visible. E para escribir su texto o mostrar lo que guarda la máquina de al lado.",
  roboport: "Con cable y mini-drones dentro (E): su anillo marca los 72 m que cubre. Pon almacenes en su zona.",
};
/** Each suit slot: its name and what its gear does. */
const WEAR_USE: Record<GearSlot, [string, string]> = {
  face: ["ROSTRO", "Filtra el aire de las zonas tóxicas: sin él, el gas te deja inconsciente en segundos."],
  back: ["ESPALDA", "Mantén ESPACIO en el aire para subir pisos o cruzar ríos; se recarga al pisar suelo."],
  hands: ["MANOS", "Junto a un cable, F te engancha y te deslizas por él hacia donde miras; F o ESPACIO te sueltan."],
};
const MAX_FUEL = Math.max(...IDS.map((id) => ITEMS[id].fuelMJ ?? 0));

/** Inventario: a slot per item carried and the selected item's card (or an empty state). */
export const inventoryPage: Page = {
  draw(c) {
    const item = inventoryItem(c.sel, c.inventory);
    itemGrid(c);
    if (item) card(c, item);
  },
  click(id, c) {
    if (ITEM_GRID.click(id)) return null;
    const item = id.startsWith("item:") ? id.slice(5) : null;
    if (id === "compare") c.sel.compareFuel = !c.sel.compareFuel;
    if (isItemId(item)) {
      c.sel.item = item;
      c.sel.compareFuel = false;
    }
    if (id === "place" && (c.inventory[c.sel.item] ?? 0) > 0) return { t: "place", item: c.sel.item };
    if (id === "wire" && (c.inventory.cable ?? 0) > 0) return { t: "wire", from: null };
    if (id === "lay" && (c.inventory[c.sel.item] ?? 0) > 0)
      return { t: "lay", from: null, port: null, tier: tierOf(c.sel.item) };
    if (id === "pipe" && (c.inventory.pipe ?? 0) > 0) return { t: "pipe", from: null };
    if (id === "rail" && (c.inventory.rail ?? 0) > 0) return { t: "track", from: null };
    if (id === "equip" && ITEMS[c.sel.item].slot && (c.inventory[c.sel.item] ?? 0) > 0)
      return { t: "equip", item: c.sel.item };
    return null;
  },
  /** The wheel over the slots scrolls them. */
  pointer(_c, p) {
    return { redraw: ITEM_GRID.wheel(p) };
  },
};

function card({ ui, inventory, gear, sel }: HoloContext, item: ItemId) {
  const def = ITEMS[item];
  const n = inventory[item] ?? 0;
  drawPreviewFrame(ui, `${n} / ${def.stackSize}`);
  const x = 922;
  ui.text(def.name.toUpperCase(), x, 122, { size: 26, bold: true, maxW: 322 });
  ui.text(kindTag(def, true), x, 150, {
    size: 13,
    bold: true,
    color: C.cyan,
  });
  let y = ui.wrap(def.description, x, 182, 320, 23, { size: 16 });
  const rows: Array<[string, string]> = [
    ["En el inventario", String(n)],
    ["Pila máxima", String(def.stackSize)],
  ];
  const type = MACHINE_FOR_ITEM[item];
  if (type) rows.push(["Huella", `${(MACHINES[type].radius * 2).toFixed(1)} m`]);
  for (const [k, v] of rows) {
    ui.text(k, x, y + 6, { size: 14, color: C.dim });
    ui.text(v, 1244, y + 6, { size: 15, bold: true, align: "right" });
    ui.fill(x, y + 20, 322, 1, C.faint);
    y += 28;
  }
  if (def.fuelMJ && sel.compareFuel) {
    label(ui, "VALOR COMO COMBUSTIBLE", 656, 420);
    const fuels = IDS.filter((id) => ITEMS[id].fuelMJ);
    const step = fuels.length > 5 ? 19 : 26; // the high-energy fuels made the list longer: tighter rows, same block
    fuels.forEach((id, i) => {
      const fy = 442 + i * step;
      const mj = ITEMS[id].fuelMJ ?? 0;
      ui.text(ITEMS[id].short, 658, fy + 7, { size: step > 20 ? 17 : 14, color: id === item ? C.text : C.dim });
      ui.bar(780, fy + 2, 330, 10, mj / MAX_FUEL, id === item ? C.amber : "rgba(255,192,74,0.35)");
      ui.text(`${mj} MJ`, 1244, fy + 7, { size: step > 20 ? 17 : 14, bold: true, align: "right" });
    });
    const secs = Math.round((def.fuelMJ * 1000) / MACHINES.extractor.drawKW);
    const text = `1 unidad = ${secs} s de un extractor · ${n} unidades ≈ ${Math.round((secs * n) / 60)} min`;
    ui.text(text, 658, 452 + fuels.length * step, { size: 15, color: C.dim });
  } else if (item === "rover" || item === "hover") {
    ui.button("place", `DESPLEGAR ${ITEMS[item].short.toUpperCase()}`, 656, 510, 350, 52, n > 0);
  } else if (type) {
    label(ui, "DESPLIEGUE", 656, 420);
    ui.wrap(DEPLOY[type], 658, 454, 580, 26, { size: 17 });
    ui.button("place", n > 0 ? "COLOCAR" : "SIN KITS", 656, 530, 300, 52, n > 0);
  } else if (def.slot) {
    const worn = gear[def.slot];
    const [where, use] = WEAR_USE[def.slot];
    label(ui, `EQUIPO · ${where}`, 656, 420);
    const text = worn ? `Ya llevas ${ITEMS[worn].name}: al equipar este, el otro vuelve al inventario.` : use;
    ui.wrap(text, 658, 454, 580, 26, { size: 17 });
    ui.button("equip", "EQUIPAR", 656, 530, 300, 52, n > 0);
  } else if (item === "cable") {
    label(ui, "TENDIDO", 656, 420);
    ui.wrap(
      `Clic en un generador y luego en la máquina a alimentar. Cada rollo cubre ${CABLE.METERS_PER_ITEM} m; un tramo llega hasta ${CABLE.MAX_SPAN} m. Quitar el cable te devuelve los rollos.`,
      658,
      454,
      580,
      26,
      { size: 17 },
    );
    ui.button("wire", n > 0 ? "TENDER CABLE" : "SIN CABLE", 656, 530, 300, 52, n > 0);
  } else if (tierOf(item)) {
    label(ui, "TENDIDO", 656, 420);
    const mk2 = LAY_NOTE[tierOf(item) ?? 1];
    const text = `Clic en una boca (cian salida, ámbar entrada) y luego en una del otro color; desde una salida, clic en el suelo pone un soporte (1 cinta normal) y sigue. Cada cinta cubre ${BELT.METERS_PER_ITEM} m; un tramo llega hasta ${BELT.MAX_SPAN} m.${mk2}`;
    ui.wrap(text, 658, 454, 580, 26, { size: 17 });
    ui.button("lay", n > 0 ? "TENDER CINTA" : "SIN CINTA", 656, 530, 300, 52, n > 0);
  } else if (item === "pipe") {
    label(ui, "TENDIDO", 656, 420);
    const text = `Clic en una bomba, turbina o soporte y luego en otra; clic en el suelo pone un soporte (1 tubería) y sigue. Cada tubería cubre ${PIPE.METERS_PER_ITEM} m; un tramo llega hasta ${PIPE.MAX_SPAN} m.`;
    ui.wrap(text, 658, 454, 580, 26, { size: 17 });
    ui.button("pipe", n > 0 ? "TENDER TUBERÍA" : "SIN TUBERÍA", 656, 530, 300, 52, n > 0);
  } else if (item === "rail") {
    label(ui, "TENDIDO", 656, 420);
    const text = `Clic en una boca de vía de una estación o un pilar, luego en otra o en el suelo / el agua (pone un pilar con 1 vía y sigue). Cada vía cubre ${RAIL.METERS_PER_ITEM} m; un tramo va de ${RAIL.MIN_SPAN} a ${RAIL.MAX_SPAN} m, pendiente máx. 20 %. Mantén X sobre una vía para quitarla.`;
    ui.wrap(text, 658, 454, 580, 26, { size: 17 });
    ui.button("rail", n > 0 ? "TENDER VÍA" : "SIN VÍAS", 656, 530, 300, 52, n > 0);
  } else if (def.kind === "structure") {
    label(ui, "CONSTRUCCIÓN", 656, 420);
    ui.wrap(BUILD_HELP, 658, 454, 580, 26, { size: 17 });
    ui.button("place", n > 0 ? "CONSTRUIR" : "SIN PIEZAS", 656, 530, 300, 52, n > 0);
  } else inventorySummary(ui, item);
  ui.button(`codex:${item}`, "VER FICHA Y CADENA", 656, 602, def.fuelMJ ? 358 : 588, 48);
  if (def.fuelMJ)
    ui.button("compare", sel.compareFuel ? "ORIGEN Y USOS" : "COMPARAR MJ", 1026, 602, 218, 48, true, C.amber, 17);
}

const BUILD_HELP =
  "Encaja en la rejilla de 8 m de la pieza vecina: junto a un cimiento, en el borde (muros) o encima de un muro (el piso de arriba). R gira, mantén X para desmontar.";
