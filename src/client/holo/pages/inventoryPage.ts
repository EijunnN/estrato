import { type GearSlot, ITEMS, type ItemId, isItemId } from "../../../shared/data/items";
import { MACHINE_FOR_ITEM, MACHINES, type MachineType } from "../../../shared/data/machines";
import { tierOf } from "../../../shared/data/ports";
import { gradeOf, isPipeItem } from "../../../shared/hydraulics/lines";
import { t } from "../../../shared/i18n/t";
import { BELT } from "../../../shared/rules/belts";
import { PIPE } from "../../../shared/rules/pipes";
import { CABLE } from "../../../shared/rules/wiring";
import { RAIL } from "../../../shared/trains/railCurve";
import { inventorySummary } from "../codex/links";
import { C } from "../HoloUI";
import type { PlainKey } from "../pageTypes";
import { drawPreviewFrame, label } from "./chrome";
import { type HoloContext, inventoryItem, kindTag, type Page } from "./context";
import { ITEM_GRID, itemGrid } from "./inventory/itemGrid";

const IDS = Object.keys(ITEMS) as ItemId[];
/** The deployment note of each machine whose text is ours; the rest read the item's own description. */
const DEPLOY: Partial<Record<MachineType, PlainKey>> = {
  extractor: "holoPagesMore.deployExtractor",
  generator: "holoPagesMore.deployGenerator",
  pole: "holoPagesMore.deployPole",
  smelter: "holoPagesMore.deploySmelter",
  storage: "holoPagesMore.deployStorage",
  support: "holoPagesMore.deploySupport",
  splitter: "holoPagesMore.deploySplitter",
  merger: "holoPagesMore.deployMerger",
  smart_splitter: "holoPagesMore.deploySmartSplitter",
  lift: "holoPagesMore.deployLift",
  assembler: "holoPagesMore.deployAssembler",
  pump: "holoPagesMore.deployPump",
  turbine: "holoPagesMore.deployTurbine",
  pipe_support: "holoPagesMore.deployPipeSupport",
  nexus: "holoPagesMore.deployNexus",
  solar: "holoPagesMore.deploySolar",
  battery: "holoPagesMore.deployBattery",
  drone_port: "holoPagesMore.deployDronePort",
  train_station: "holoPagesMore.deployTrainStation",
  rail_pillar: "holoPagesMore.deployRailPillar",
  fluid_tank: "holoPagesMore.deployFluidTank",
  gas_collector: "holoPagesMore.deployGasCollector",
  refinery: "holoPagesMore.deployRefinery",
  reactor: "holoPagesMore.deployReactor",
  manufacturer: "holoPagesMore.deployManufacturer",
  floodlight: "holoPagesMore.deployFloodlight",
  radar_tower: "holoPagesMore.deployRadarTower",
  power_tower: "holoPagesMore.deployPowerTower",
  logic_sensor: "holoPagesMore.deployLogicSensor",
  power_switch: "holoPagesMore.deployPowerSwitch",
  sign_panel: "holoPagesMore.deploySignPanel",
  roboport: "holoPagesMore.deployRoboport",
};
const deployText = (type: MachineType): string => {
  const key = DEPLOY[type];
  return key ? t(key) : ITEMS[MACHINES[type].item].description;
};
/** Each suit slot: its name and what its gear does. */
const WEAR_USE: Record<GearSlot, [PlainKey, PlainKey]> = {
  face: ["holoPagesMore.wearFaceName", "holoPagesMore.wearFaceUse"],
  back: ["holoPagesMore.wearBackName", "holoPagesMore.wearBackUse"],
  hands: ["holoPagesMore.wearHandsName", "holoPagesMore.wearHandsUse"],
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
    if (id === "pipe" && (c.inventory[c.sel.item] ?? 0) > 0)
      return { t: "pipe", from: null, grade: gradeOf(c.sel.item) };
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
    [t("holoPagesMore.inInventory"), String(n)],
    [t("holoPagesMore.maxStack"), String(def.stackSize)],
  ];
  const type = MACHINE_FOR_ITEM[item];
  if (type) rows.push([t("holoPagesMore.footprint"), `${(MACHINES[type].radius * 2).toFixed(1)} m`]);
  for (const [k, v] of rows) {
    ui.text(k, x, y + 6, { size: 14, color: C.dim });
    ui.text(v, 1244, y + 6, { size: 15, bold: true, align: "right" });
    ui.fill(x, y + 20, 322, 1, C.faint);
    y += 28;
  }
  if (def.fuelMJ && sel.compareFuel) {
    label(ui, t("holoPagesMore.fuelValue"), 656, 420);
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
    const text = t("holoPagesMore.fuelTime", { s: secs, n, min: Math.round((secs * n) / 60) });
    ui.text(text, 658, 452 + fuels.length * step, { size: 15, color: C.dim });
  } else if (item === "rover" || item === "hover") {
    ui.button(
      "place",
      t("holoPagesMore.deployItem", { item: ITEMS[item].short.toUpperCase() }),
      656,
      510,
      350,
      52,
      n > 0,
    );
  } else if (type) {
    label(ui, t("holoPagesMore.deployment"), 656, 420);
    ui.wrap(deployText(type), 658, 454, 580, 26, { size: 17 });
    ui.button("place", n > 0 ? t("holoPagesMore.place") : t("holoPagesMore.noKits"), 656, 530, 300, 52, n > 0);
  } else if (def.slot) {
    const worn = gear[def.slot];
    const [where, use] = WEAR_USE[def.slot];
    label(ui, t("holoPagesMore.gearHead", { where: t(where) }), 656, 420);
    const text = worn ? t("holoPagesMore.swapNote", { name: ITEMS[worn].name }) : t(use);
    ui.wrap(text, 658, 454, 580, 26, { size: 17 });
    ui.button("equip", t("holoPagesMore.equipBtn"), 656, 530, 300, 52, n > 0);
  } else if (item === "cable") {
    label(ui, t("holoPagesMore.laying"), 656, 420);
    ui.wrap(t("holoPagesMore.cableHelp", { m: CABLE.METERS_PER_ITEM, span: CABLE.MAX_SPAN }), 658, 454, 580, 26, {
      size: 17,
    });
    ui.button("wire", n > 0 ? t("holoPagesMore.layCable") : t("holoPagesMore.noCable"), 656, 530, 300, 52, n > 0);
  } else if (tierOf(item)) {
    label(ui, t("holoPagesMore.laying"), 656, 420);
    const tier = tierOf(item) ?? 1;
    const rates = ["", "", "", "", "Mk3 · 360/min", "Mk4 · 600/min", "Mk5 · 900/min"];
    const speed = rates[tier] ?? "";
    const note = tier === 2 ? t("holoPagesMore.beltNote2") : tier === 3 ? t("holoPagesMore.beltNote3") : speed;
    const text = t("holoPagesMore.beltHelp", { m: BELT.METERS_PER_ITEM, span: BELT.MAX_SPAN, note });
    ui.wrap(text, 658, 454, 580, 26, { size: 17 });
    ui.button("lay", n > 0 ? t("holoPagesMore.layBelt") : t("holoPagesMore.noBelt"), 656, 530, 300, 52, n > 0);
  } else if (isPipeItem(item)) {
    label(ui, t("holoPagesMore.laying"), 656, 420);
    const text = t("holoPagesMore.pipeHelp", { m: PIPE.METERS_PER_ITEM, span: PIPE.MAX_SPAN });
    ui.wrap(text, 658, 454, 580, 26, { size: 17 });
    ui.button("pipe", n > 0 ? t("holoPagesMore.layPipe") : t("holoPagesMore.noPipe"), 656, 530, 300, 52, n > 0);
  } else if (item === "rail") {
    label(ui, t("holoPagesMore.laying"), 656, 420);
    const text = t("holoPagesMore.railHelp", { m: RAIL.METERS_PER_ITEM, min: RAIL.MIN_SPAN, max: RAIL.MAX_SPAN });
    ui.wrap(text, 658, 454, 580, 26, { size: 17 });
    ui.button("rail", n > 0 ? t("holoPagesMore.layTrack") : t("holoPagesMore.noTracks"), 656, 530, 300, 52, n > 0);
  } else if (def.kind === "structure") {
    label(ui, t("holoPagesMore.building"), 656, 420);
    ui.wrap(t("holoPagesMore.buildHelp"), 658, 454, 580, 26, { size: 17 });
    ui.button("place", n > 0 ? t("holoPagesMore.build") : t("holoPagesMore.noPieces"), 656, 530, 300, 52, n > 0);
  } else inventorySummary(ui, item);
  ui.button(`codex:${item}`, t("holoPagesMore.viewEntry"), 656, 602, def.fuelMJ ? 358 : 588, 48);
  if (def.fuelMJ)
    ui.button(
      "compare",
      sel.compareFuel ? t("holoPagesMore.originUses") : t("holoPagesMore.compareMj"),
      1026,
      602,
      218,
      48,
      true,
      C.amber,
      17,
    );
}
