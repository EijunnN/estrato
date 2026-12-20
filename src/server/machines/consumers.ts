import type { ItemId } from "../../shared/data/items";
import { MACHINES, type MachineType } from "../../shared/data/machines";
import { liftFloors } from "../../shared/data/ports";
import { isGravity } from "../../shared/gravity/catalog";
import { priority } from "../../shared/grid/electric";
import { defaultLogic, LOGIC_TYPES, sanitizeLogic, sanitizeText } from "../../shared/logic/logic";
import { drillsOre, richness, seam } from "../../shared/mills/cycles";
import type { Inventory, MachineState } from "../../shared/net/protocol";
import { levelOf, OVERCLOCKABLE, speedMult } from "../../shared/overclock/overclock";
import { canProcess } from "../../shared/petro/process";
import { isPetro, isPlant, isWell } from "../../shared/petro/types";
import { isLab } from "../../shared/physics/catalog";
import { efficiency } from "../../shared/physics/cycles";
import { botsOf } from "../../shared/robots/robots";
import { canRun, cycleOf, MAKERS } from "../../shared/rules/production";
import { gravityWants, tidyGravity } from "../gravity/machines";
import { type Gave, runProcess } from "../petro/process";
import { tidyPetro } from "../petro/tidy";

/** A machine as saved: saves from before smelters and storage (v1) lack their fields. */
export type SavedMachine = Pick<MachineState, "id" | "type" | "x" | "z" | "rot" | "hue" | "node"> &
  Partial<MachineState>;

/** A drone port starts sending on channel 1, with no drone on its pad. */
const PORT_DEFAULTS = { droneMode: "send", channel: 1, hasDrone: false, droneStatus: "none", recharge: 0 } as const;
/** A gas collector holds gas, a tank nothing yet. */
const FLUID_DEFAULTS = { gas_collector: { fluid: "gas" }, fluid_tank: { fluid: null } } as const;
/** A train station starts loading for line 1, with no train. */
const STATION_DEFAULTS = { trainMode: "load", trainLine: 1, trainStatus: "empty" } as const;

/** A machine just placed: empty and off. Extractors saved before coal (no `ore`) drilled ferrite. */
export function blankMachine(m: SavedMachine): MachineState {
  const out: MachineState = {
    ...(m.type === "drone_port" ? PORT_DEFAULTS : m.type === "train_station" ? STATION_DEFAULTS : {}),
    ...(m.type === "gas_collector" || m.type === "fluid_tank" ? FLUID_DEFAULTS[m.type] : {}),
    ...(OVERCLOCKABLE.has(m.type) ? { overclock: 0 as const } : {}),
    ore: drillsOre(m.type) ? "ferrite_ore" : null,
    stored: 0,
    fuel: {},
    burn: 0,
    working: false,
    powered: false,
    load: 0,
    recipe: null,
    input: {},
    output: {},
    progress: 0,
    items: {},
    water: 0,
    ...m,
  };
  if (m.type === "excavator" && m.node !== null) out.ore = seam(m.node).item;
  delete out.shed;
  delete out.cutKW;
  delete out.sector;
  delete out.meter;
  if (out.type === "breaker") out.gridPriority = priority(out.gridPriority);
  else delete out.gridPriority;
  if (out.type === "battery_bank")
    out.charge = Number.isFinite(out.charge) ? Math.max(0, Math.min(out.charge!, MACHINES.battery_bank.capacity)) : 0;
  if (out.overclock !== undefined) out.overclock = levelOf(out); // no stray value from a save
  if (out.type === "lift" && out.floors !== undefined)
    out.floors = liftFloors(out); // v17: 1..4 floors
  else delete out.floors;
  // v24: a logic piece always has clean settings (a sign a text too); nothing else keeps any.
  if (LOGIC_TYPES.has(out.type)) out.logic = sanitizeLogic(out.type, out.logic, defaultLogic(out.type));
  else delete out.logic;
  if (out.type === "sign_panel") out.text = sanitizeText(out.text);
  if (isGravity(m.type)) tidyGravity(out);
  tidyPetro(out);
  if (isLab(m.type)) {
    out.cooling = 0;
    out.temperature = Math.min(100, Math.max(20, m.temperature ?? 20));
    out.tripped = out.temperature >= 100 || (!!m.tripped && out.temperature > 60);
  }
  return out;
}

export const newMachine = (
  id: number,
  type: MachineType,
  x: number,
  z: number,
  rot: number,
  hue: number,
  node: number | null,
  ore?: ItemId,
) => blankMachine({ id, type, x, z, rot, hue, node, ...(ore ? { ore } : {}) });

/** Machines that fill their own buffer with a fluid while powered: water pumps, gas collectors and oil wells. */
const pumps = (type: MachineType) => type.startsWith("pump") || type === "gas_collector" || isWell(type);

/** Units in an inventory, all items together. */
export const total = (inv: Inventory) => Object.values(inv).reduce((n, v) => n + (v ?? 0), 0);

/** Does this machine ask its network for power right now? (Full or idle machines draw nothing.) */
export function wantsPower(m: MachineState): boolean {
  if (m.adrift) return false;
  if (isLab(m.type) && (m.tripped || (m.type === "cooling_tower" && !m.cooling))) return false;
  if (m.standby) return false; // paused by a player
  if (drillsOre(m.type)) return m.stored < MACHINES[m.type].capacity;
  // Pumps, gas collectors and oil wells idle once what they pumped has nowhere to go.
  if (pumps(m.type)) return m.water < MACHINES[m.type].capacity;
  if (isPlant(m.type)) return canProcess(m);
  if (m.type === "fluid_dock") return m.trainStatus === "loading" || m.trainStatus === "unloading";
  if (m.type === "fuel_station") return (m.recharge ?? 0) > 0; // a Rover waits beside it
  if (isPetro(m.type)) return true; // a pressure pump keeps its line up
  // A sending port draws while its drone flies or charges on the pad.
  if (m.type === "drone_port")
    return m.droneMode !== "receive" && !!m.hasDrone && (m.droneStatus === "away" || (m.recharge ?? 0) > 0);
  if (m.type === "train_station")
    return (
      !!m.freight?.service ||
      !!m.receivingTruck ||
      !!m.road ||
      !!m.freight?.hub ||
      m.trainStatus === "loading" ||
      m.trainStatus === "unloading"
    );
  if (m.type === "floodlight" || m.type === "radar_tower") return true; // towers draw whenever they are on
  if (isGravity(m.type) && !MAKERS.has(m.type)) return gravityWants(m);
  if (m.type === "roboport") return botsOf(m) > 0; // a roboport keeps its bots charged
  return canRun(m); // smelters, assemblers, refineries: a recipe, its ingredients (and fluid), room for what it makes
}

/** Run a powered consumer for `dt` at `factor` of full power (cores speed it up); true if what players see changed. */
export function runConsumer(
  m: MachineState,
  power: number,
  dt: number,
  produced?: (item: ItemId, n: number) => void,
  gave?: Gave,
): boolean {
  const factor = power * speedMult(m) * (isLab(m.type) ? efficiency(m.temperature ?? 20) : 1);
  if (drillsOre(m.type)) {
    const before = Math.floor(m.stored);
    m.stored = Math.min(
      MACHINES[m.type].capacity,
      m.stored + MACHINES[m.type].rate * richness(m.type, m.node) * factor * dt,
    );
    return Math.floor(m.stored) !== before;
  }
  if (pumps(m.type)) {
    const def = MACHINES[m.type];
    const before = Math.floor(m.water);
    const was = m.water;
    m.water = Math.min(def.capacity, m.water + def.rate * (m.rich ?? 1) * factor * dt);
    if (isWell(m.type)) gave?.("crude", m.water - was);
    return Math.floor(m.water) !== before;
  }
  if (isPlant(m.type)) return runProcess(m, factor, dt, produced, gave);
  if (isPetro(m.type) && m.type !== "fuel_station") return false;
  if (m.type === "drone_port") {
    if (!m.recharge) return false;
    m.recharge = Math.max(0, m.recharge - factor * dt);
    return m.recharge === 0;
  }
  if (m.type === "grav_coupler" || m.type === "hover_pad" || m.type === "fuel_station") {
    m.progress = Math.min(2, m.progress + factor * dt); // a budget the gravity system spends (seconds of full power)
    return false;
  }
  const c = cycleOf(m);
  if (!c) return false;
  const before = Math.floor(m.progress * 10);
  m.progress += (factor * dt) / c.seconds;
  let done = false;
  while (m.progress >= 1 && canRun(m)) {
    for (const [item, n] of c.uses) m.input[item] = (m.input[item] ?? 0) - n;
    if (c.fluid) m.water = Math.max(0, m.water - c.fluid[1]);
    if (m.type === "cooling_tower") m.input.coolant = (m.input.coolant ?? 0) + 1;
    else {
      m.output[c.makes[0]] = (m.output[c.makes[0]] ?? 0) + c.makes[1];
      produced?.(c.makes[0], c.makes[1]);
    }
    if (c.extra) m.output[c.extra[0]] = (m.output[c.extra[0]] ?? 0) + c.extra[1];
    m.progress -= 1;
    done = true;
  }
  if (!canRun(m)) m.progress = 0;
  return done || Math.floor(m.progress * 10) !== before;
}

export { contents } from "../../shared/build/dismantle";
