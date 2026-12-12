import type { ItemId } from "../../shared/data/items";
import { MACHINES, type MachineType } from "../../shared/data/machines";
import { liftFloors } from "../../shared/data/ports";
import { defaultLogic, LOGIC_TYPES, sanitizeLogic, sanitizeText } from "../../shared/logic/logic";
import type { Inventory, MachineState } from "../../shared/net/protocol";
import { levelOf, OVERCLOCKABLE, speedMult } from "../../shared/overclock/overclock";
import { botsOf } from "../../shared/robots/robots";
import { canRun, cycleOf } from "../../shared/rules/production";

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
    ore: m.type === "extractor" ? "ferrite_ore" : null,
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
  if (out.overclock !== undefined) out.overclock = levelOf(out); // no stray value from a save
  if (out.type === "lift" && out.floors !== undefined)
    out.floors = liftFloors(out); // v17: 1..4 floors
  else delete out.floors;
  // v24: a logic piece always has clean settings (a sign a text too); nothing else keeps any.
  if (LOGIC_TYPES.has(out.type)) out.logic = sanitizeLogic(out.type, out.logic, defaultLogic(out.type));
  else delete out.logic;
  if (out.type === "sign_panel") out.text = sanitizeText(out.text);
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

/** Units in an inventory, all items together. */
export const total = (inv: Inventory) => Object.values(inv).reduce((n, v) => n + (v ?? 0), 0);

/** Does this machine ask its network for power right now? (Full or idle machines draw nothing.) */
export function wantsPower(m: MachineState): boolean {
  if (m.standby) return false; // paused by a player
  if (m.type === "extractor") return m.stored < MACHINES.extractor.capacity;
  // Pumps and gas collectors idle once what they pumped has nowhere to go.
  if (m.type === "pump" || m.type === "gas_collector") return m.water < MACHINES[m.type].capacity;
  // A sending port draws while its drone flies or charges on the pad.
  if (m.type === "drone_port")
    return m.droneMode !== "receive" && !!m.hasDrone && (m.droneStatus === "away" || (m.recharge ?? 0) > 0);
  if (m.type === "train_station") return m.trainStatus === "loading" || m.trainStatus === "unloading";
  if (m.type === "floodlight" || m.type === "radar_tower") return true; // towers draw whenever they are on
  if (m.type === "roboport") return botsOf(m) > 0; // a roboport keeps its bots charged
  return canRun(m); // smelters, assemblers, refineries: a recipe, its ingredients (and fluid), room for what it makes
}

/** Run a powered consumer for `dt` at `factor` of full power (cores speed it up); true if what players see changed. */
export function runConsumer(m: MachineState, power: number, dt: number): boolean {
  const factor = power * speedMult(m);
  if (m.type === "extractor") {
    const before = Math.floor(m.stored);
    m.stored = Math.min(MACHINES.extractor.capacity, m.stored + MACHINES.extractor.rate * factor * dt);
    return Math.floor(m.stored) !== before;
  }
  if (m.type === "pump" || m.type === "gas_collector") {
    const def = MACHINES[m.type];
    const before = Math.floor(m.water);
    m.water = Math.min(def.capacity, m.water + def.rate * factor * dt);
    return Math.floor(m.water) !== before;
  }
  if (m.type === "drone_port") {
    if (!m.recharge) return false;
    m.recharge = Math.max(0, m.recharge - factor * dt);
    return m.recharge === 0;
  }
  const c = cycleOf(m);
  if (!c) return false;
  const before = Math.floor(m.progress * 10);
  m.progress += (factor * dt) / c.seconds;
  let done = false;
  while (m.progress >= 1 && canRun(m)) {
    for (const [item, n] of c.uses) m.input[item] = (m.input[item] ?? 0) - n;
    if (c.fluid) m.water = Math.max(0, m.water - c.fluid[1]);
    m.output[c.makes[0]] = (m.output[c.makes[0]] ?? 0) + c.makes[1];
    if (c.extra) m.output[c.extra[0]] = (m.output[c.extra[0]] ?? 0) + c.extra[1];
    m.progress -= 1;
    done = true;
  }
  if (!canRun(m)) m.progress = 0;
  return done || Math.floor(m.progress * 10) !== before;
}

export { contents } from "../../shared/build/dismantle";
