import { ITEMS, type ItemId, isItemId } from "../../../shared/data/items";
import { MACHINES, type MachineType } from "../../../shared/data/machines";
import { isFilterRule } from "../../../shared/data/ports";
import { isGravity } from "../../../shared/gravity/catalog";
import { grade } from "../../../shared/hydraulics/lines";
import { t } from "../../../shared/i18n/t";
import { LOGIC_TYPES } from "../../../shared/logic/logic";
import { drillsOre, isMill } from "../../../shared/mills/cycles";
import { OVERCLOCKABLE } from "../../../shared/overclock/overclock";
import { isPetro } from "../../../shared/petro/types";
import { isLab } from "../../../shared/physics/catalog";
import { isPlant } from "../../../shared/physics/energy";
import { beltStock } from "../../../shared/rules/belts";
import { isStore } from "../../../shared/storage/types";
import { cargoClick } from "../../campaign/cargoPanel";
import { droneClick, dronePanel } from "../../drones/dronePanel";
import { logicClick, logicPanel } from "../../frontier/logicPanel";
import { roboportClick, roboportPanel } from "../../frontier/roboportPanel";
import { gravityClick } from "../../gravity/ui/gravityControls";
import { gravityPanel } from "../../gravity/ui/gravityPanel";
import { electrical, gridClick, gridPanel } from "../../grid/panel";
import { manufacturerPanel } from "../../manufacturing/manufacturerPanel";
import { overclockClick, overclockPanel } from "../../overclock/overclockPanel";
import { labPanel } from "../../physics/labPanel";
import { plantPanel } from "../../physics/plantPanel";
import { fluidPanel, pipeRows } from "../../refining/fluidPanels";
import { reactorPanel, refineryPanel } from "../../refining/refineryPanels";
import { pillarPanel, stationClick, stationPanel } from "../../trains/ui/stationPanel";
import { utilityPanel } from "../../utility/utilityPanel";
import { roverClick, roverPanel } from "../../vehicles/roverPanel";
import { millPanel } from "../engineering/millPanel";
import { C } from "../HoloUI";
import type { HoloAction } from "../pageTypes";
import { outletClick, routes, storagePointer } from "../storage/routes";
import { nexusPanel } from "../tech/nexusPanel";
import { drawPreviewFrame } from "./chrome";
import type { HoloContext, Page } from "./context";
import { assemblerPanel } from "./machine/assembler";
import { beltPorts, portRows, returnNote, supportPanel } from "./machine/belts";
import { cables, header } from "./machine/common";
import { batteryPanel, extractorPanel, generatorPanel, polePanel, renewablePanel } from "./machine/power";
import { liftPanel, routerPanel, smartPanel } from "./machine/routers";
import { smelterPanel } from "./machine/smelter";
import { storagePanel } from "./machine/storage";
import { pipeBlock, pipeSupportPanel, pumpPanel, turbinePanel } from "./machine/water";
import { controlClick, machineControls } from "./tools/machineControls";
import { batchBar, batchClick, batchCount } from "./tools/transferBatch";

const ITEM_OPS = { fuel: true, load: true, store: true, withdraw: false } as const;
const isItemOp = (op: string): op is keyof typeof ITEM_OPS => Object.hasOwn(ITEM_OPS, op);
const PIPE_Y: Partial<Record<MachineType, number>> = {
  concrete_plant: 560,
  pump: 434,
  pump2: 434,
  pump3: 434,
  pump4: 434,
  thermal: 560,
  fusion: 544,
  annihilator: 544,
  turbine: 544,
  fluid_tank: 434,
  gas_collector: 434,
  refinery: 560,
  reactor: 566,
};
export const machinePage: Page = {
  pointer: storagePointer,
  draw(c) {
    if ((c.sel.machine ?? 0) < 0) return roverPanel(c);
    const m = c.sel.machine === null ? undefined : c.machineById(c.sel.machine);
    if (!m) {
      c.ui.text(t("holoMachine.gone"), 40, 160, { size: 22, color: C.amber });
      return;
    }
    const net = c.networkOf(m.id).stats;
    header(c, m, net);
    machineControls(c, m);
    batchBar(c, m);
    if (electrical(m)) gridPanel(c, m);
    else if (isMill(m.type)) millPanel(c, m, net);
    else if (isLab(m.type)) labPanel(c, m, m.type);
    else if (isGravity(m.type)) gravityPanel(c, m, net);
    else if (drillsOre(m.type)) extractorPanel(c, m, net);
    else if (m.type === "generator") generatorPanel(c, m, net);
    else if (m.type === "smelter") smelterPanel(c, m, net);
    else if (isStore(m.type)) storagePanel(c, m);
    else if (m.type === "support") supportPanel(c, m);
    else if (m.type === "splitter" || m.type === "merger") routerPanel(c, m);
    else if (m.type === "smart_splitter") smartPanel(c, m);
    else if (m.type === "lift") liftPanel(c, m);
    else if (m.type === "assembler") assemblerPanel(c, m, net);
    else if (m.type.startsWith("pump")) pumpPanel(c, m, net);
    else if (m.type === "thermal" || m.type === "turbine") turbinePanel(c, m, net);
    else if (isPlant(m.type)) plantPanel(c, m, m.type, net);
    else if (m.type === "pipe_support") pipeSupportPanel(c, m);
    else if (m.type === "nexus") nexusPanel(c);
    else if (m.type === "hydro" || m.type === "solar") renewablePanel(c, m, net);
    else if (m.type === "battery" || m.type === "battery_bank") batteryPanel(c, m, net);
    else if (m.type === "drone_port") dronePanel(c, m);
    else if (m.type === "train_station") stationPanel(c, m);
    else if (m.type === "rail_pillar") pillarPanel(c);
    else if (m.type === "fluid_tank" || m.type === "gas_collector" || isPetro(m.type)) fluidPanel(c, m, net);
    else if (m.type === "refinery") refineryPanel(c, m, net);
    else if (m.type === "reactor") reactorPanel(c, m, net);
    else if (m.type === "manufacturer") manufacturerPanel(c, m, net);
    else if (m.type === "floodlight" || m.type === "radar_tower") utilityPanel(c, m, net);
    else if (m.type === "roboport") roboportPanel(c, m);
    else if (LOGIC_TYPES.has(m.type)) logicPanel(c, m);
    else polePanel(c, net);
    drawPreviewFrame(c.ui, `#${m.id}`);
    if (OVERCLOCKABLE.has(m.type)) overclockPanel(c, m, net);
    else c.ui.wrap(ITEMS[MACHINES[m.type].item].description, 922, 130, 320, 24, { size: 16 });
    c.ui.button("op:dismantle", t("holoMachine.dismantle"), 922, 330, 322, 46, true, C.bad);
    const note = returnNote(c, m);
    c.ui.wrap(note, 922, 392, 322, 17, { size: 13, color: C.dim });
    if (isStore(m.type)) return routes(c, m);
    cables(c, m);
    // Three or more mouths in compact rows: under the preview if the right column holds cables, else there.
    if (
      isMill(m.type) ||
      isLab(m.type) ||
      m.type === "thermal" ||
      m.type === "assembler" ||
      m.type === "refinery" ||
      m.type === "manufacturer" ||
      m.type === "reactor" ||
      (isGravity(m.type) && MACHINES[m.type].ports.length > 2)
    )
      portRows(c, m, 652, 434, 250);
    else if (isPetro(m.type)) return pipeRows(c, m);
    else if (MACHINES[m.type].ports.length > 2) portRows(c, m, 922, 448, 322);
    else beltPorts(c, m);
    const pipeY = PIPE_Y[m.type];
    if (pipeY) pipeBlock(c, m, 652, pipeY, 250);
  },
  click(id, c) {
    const m = c.sel.machine;
    if (m === null) return null;
    if (m < 0) return roverClick(c, id);
    if (id.startsWith("outlet:")) {
      outletClick(c, m, id);
      return null;
    }
    if (id.startsWith("op:outlet:") && c.sel.warehouse?.id === m) c.sel.warehouse.port = undefined;
    if (id.startsWith("op:priority:")) return { t: "machine", id: m, op: "priority", port: Number(id.split(":")[2]) };
    if (id === "wire") return (c.inventory.cable ?? 0) > 0 ? { t: "wire", from: m } : null;
    if (id.startsWith("unwire:")) return { t: "unwire", cable: Number(id.slice(7)) };
    if (id.startsWith("lay:"))
      return beltStock(c.inventory) > 0 ? { t: "lay", from: m, port: Number(id.slice(4)) } : null;
    if (id.startsWith("unbelt:")) return { t: "unbelt", belt: Number(id.slice(7)) };
    if (id.startsWith("pipe:")) return { t: "pipe", from: m, grade: grade(Number(id.slice(5))) };
    if (id.startsWith("unpipe:")) return { t: "unpipe", pipe: Number(id.slice(7)) };
    if (id === "tree") {
      c.sel.page = "tech";
      c.sel.tech = c.tech.active ?? c.sel.tech;
      return null;
    }
    if (id.startsWith("drone:")) return droneClick(id, m);
    if (id.startsWith("phase:")) return cargoClick(id, m);
    if (id.startsWith("grid:")) return gridClick(id, m, c);
    if (id.startsWith("train:")) return stationClick(id, m, c);
    if (id.startsWith("oc:")) return overclockClick(id, c.machineById(m), c.inventory.overclock_core ?? 0);
    const extra = logicClick(id, c.machineById(m)) ?? roboportClick(id, m) ?? gravityClick(id, c.machineById(m));
    if (extra !== undefined) return extra;
    if (batchClick(id)) return null;
    const control = controlClick(id, m, c);
    if (control) return control;
    if (!id.startsWith("op:")) return null;
    const [, op = "", item, rule] = id.split(":");
    if (op === "take") return lot(c, m, op, null);
    if (
      op === "same" ||
      op === "collect" ||
      op === "dismantle" ||
      op === "reverse" ||
      op === "toggle_standby" ||
      op === "drain"
    )
      return { t: "machine", id: m, op };
    if (op === "filter" || op === "outlet")
      return isFilterRule(rule) ? { t: "machine", id: m, op, port: Number(item), rule } : null;
    if (op === "contribute") return isItemId(item) ? { t: "machine", id: m, op, item } : { t: "machine", id: m, op };
    if (op === "recipe" && item) return { t: "machine", id: m, op, recipe: item };
    if (!isItemOp(op) || !isItemId(item)) return null;
    if (ITEM_OPS[op] && (c.inventory[item] ?? 0) <= 0) return null;
    return lot(c, m, op, item);
  },
};
function lot(c: HoloContext, id: number, op: "take" | keyof typeof ITEM_OPS, item: ItemId | null): HoloAction | null {
  const m = c.machineById(id);
  const count = m ? batchCount(op, m, item, c.inventory) : undefined;
  if (count === null) return null;
  const action: HoloAction = { t: "machine", id, op };
  if (item) action.item = item;
  if (count !== undefined) action.count = count;
  return action;
}
