import { ITEMS, isItemId } from "../../shared/data/items";
import { MACHINES, type MachineType } from "../../shared/data/machines";
import type { FilterRule, Filters } from "../../shared/data/ports";
import { assembleRecipe } from "../../shared/data/production/assembling";
import { manufactureRecipe } from "../../shared/data/production/manufacturing";
import { refineRecipe } from "../../shared/data/production/refining";
import { SMELTING, smeltRecipe } from "../../shared/data/production/smelting";
import type { LogicCfg } from "../../shared/logic/fields";
import { defaultLogic, LOGIC_TYPES } from "../../shared/logic/logic";
import type { DroneMode } from "../../shared/net/droneMsgs";
import type { ClientMsg, MachineState } from "../../shared/net/protocol";
import type { TrainMode } from "../../shared/net/trainMsgs";

/** What COPIAR CONFIG takes from a machine: an assembler's or refinery's recipe, a smart splitter's rules, a drone port's settings. */
export type MachineConfig =
  | { type: "smelter"; recipe: string }
  | { type: "train_station"; trainMode: TrainMode; trainLine: number }
  | { type: "assembler"; recipe: string }
  | { type: "refinery"; recipe: string }
  | { type: "manufacturer"; recipe: string }
  | { type: "smart_splitter"; filters: Filters }
  | { type: "logic_sensor" | "power_switch" | "sign_panel"; logic: LogicCfg; text?: string }
  | { type: "drone_port"; mode: DroneMode; channel: number };

/** Machines whose settings can be copied and pasted. */
export const CONFIGURABLE: ReadonlySet<MachineType> = new Set<MachineType>([
  "smelter",
  "train_station",
  "assembler",
  "refinery",
  "manufacturer",
  "smart_splitter",
  "drone_port",
  ...LOGIC_TYPES,
]);

/** The settings on the suit's clipboard (one for the whole session, like a real clipboard). */
export const configClipboard: { value: MachineConfig | null } = { value: null };

/** A machine's settings, or why there is nothing to copy. */
export function copyConfig(m: MachineState): MachineConfig | string {
  if (m.type === "smelter") return { type: m.type, recipe: m.recipe ?? SMELTING[0].id };
  if (m.type === "train_station")
    return { type: m.type, trainMode: m.trainMode ?? "load", trainLine: m.trainLine ?? 1 };
  if (m.type === "assembler" || m.type === "refinery")
    return m.recipe ? { type: m.type, recipe: m.recipe } : "Sin receta que copiar";
  if (m.type === "manufacturer") return m.recipe ? { type: m.type, recipe: m.recipe } : "Sin receta que copiar";
  if (m.type === "logic_sensor" || m.type === "power_switch" || m.type === "sign_panel")
    return { type: m.type, logic: m.logic ?? defaultLogic(m.type), ...(m.text ? { text: m.text } : {}) };
  if (m.type === "smart_splitter") return { type: "smart_splitter", filters: m.filters ?? ["any", "any", "any"] };
  if (m.type === "drone_port") return { type: "drone_port", mode: m.droneMode ?? "send", channel: m.channel ?? 1 };
  return `${MACHINES[m.type].name}: no tiene configuración`;
}

/** The messages that give machine `m` the settings `cfg`, or why they do not fit it. */
export function pasteConfig(cfg: MachineConfig | null, m: MachineState): ClientMsg[] | string {
  if (!cfg) return "No hay ninguna configuración copiada";
  if (cfg.type !== m.type) return `La configuración copiada es de un ${MACHINES[cfg.type].name.toLowerCase()}`;
  const id = m.id;
  if ("logic" in cfg) return [{ t: "logic_set", id, cfg: cfg.logic, ...(cfg.text ? { text: cfg.text } : {}) }];
  if (cfg.type === "train_station")
    return [
      { t: "train", id, op: "mode", mode: cfg.trainMode },
      { t: "train", id, op: "line", line: cfg.trainLine },
    ];
  if (cfg.type === "smelter" || cfg.type === "assembler" || cfg.type === "refinery" || cfg.type === "manufacturer")
    return [{ t: "machine", id, op: "recipe", recipe: cfg.recipe }];
  if (cfg.type === "smart_splitter")
    return cfg.filters.map((rule, port): ClientMsg => ({ t: "machine", id, op: "filter", port, rule }));
  return [
    { t: "drone", id, op: "mode", mode: cfg.mode },
    { t: "drone", id, op: "channel", channel: cfg.channel },
  ];
}

/** One line saying what the clipboard holds (the page shows it under the buttons). */
export function describeConfig(cfg: MachineConfig | null): string {
  if (!cfg) return "Portapapeles vacío";
  if ("logic" in cfg)
    return `${MACHINES[cfg.type].name} · canal ${cfg.logic.ch || "—"}${cfg.text ? ` · ${cfg.text}` : ""}`;
  if (cfg.type === "train_station")
    return `Estación · ${cfg.trainMode === "load" ? "Carga" : "Descarga"} · línea ${cfg.trainLine}`;
  if (cfg.type === "smelter") return `Fundidora · ${ITEMS[smeltRecipe(cfg.recipe)?.output ?? "ferrite_ingot"].name}`;
  const r = cfg.type === "assembler" ? assembleRecipe(cfg.recipe) : undefined;
  if (cfg.type === "assembler") return `Ensamblador · ${r ? ITEMS[r.output].name : cfg.recipe}`;
  if (cfg.type === "refinery") return `Refinería · ${refineRecipe(cfg.recipe)?.name ?? cfg.recipe}`;
  if (cfg.type === "manufacturer") return `Manufacturador · ${manufactureRecipe(cfg.recipe)?.name ?? cfg.recipe}`;
  if (cfg.type === "smart_splitter") return `Divisor · ${cfg.filters.map(ruleName).join(" / ")}`;
  return `Puerto · ${cfg.mode === "send" ? "ENVÍO" : "RECEPCIÓN"} · canal ${cfg.channel}`;
}

const RULES: Record<string, string> = { any: "Cualquiera", overflow: "Excedente", none: "Cerrada" };
const ruleName = (rule: FilterRule) => RULES[rule] ?? (isItemId(rule) ? ITEMS[rule].short : rule);

/**
 * Copy or paste on machine `m` (its page buttons, or SHIFT+C / SHIFT+V looking at it): the toast text and color.
 * Pasting sends the same messages its page would, so the server checks reach and rules as usual.
 */
export function useConfig(op: "copy" | "paste", m: MachineState, send: (msg: ClientMsg) => void): [string, string] {
  if (op === "copy") {
    const cfg = copyConfig(m);
    if (typeof cfg === "string") return [cfg, "#ffc04a"];
    configClipboard.value = cfg;
    return ["Configuración copiada", "#7dffa4"];
  }
  const msgs = pasteConfig(configClipboard.value, m);
  if (typeof msgs === "string") return [msgs, "#ffc04a"];
  for (const msg of msgs) send(msg);
  return ["Configuración pegada", "#7dffa4"];
}
