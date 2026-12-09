import { ITEMS, isItemId } from "../../shared/data/items";
import { MACHINES, type MachineType } from "../../shared/data/machines";
import type { FilterRule, Filters } from "../../shared/data/ports";
import { assembleRecipe } from "../../shared/data/production/assembling";
import { manufactureRecipe } from "../../shared/data/production/manufacturing";
import { refineRecipe } from "../../shared/data/production/refining";
import type { DroneMode } from "../../shared/net/droneMsgs";
import type { ClientMsg, MachineState } from "../../shared/net/protocol";

/** What COPIAR CONFIG takes from a machine: an assembler's or refinery's recipe, a smart splitter's rules, a drone port's settings. */
export type MachineConfig =
  | { type: "assembler"; recipe: string }
  | { type: "refinery"; recipe: string }
  | { type: "manufacturer"; recipe: string }
  | { type: "smart_splitter"; filters: Filters }
  | { type: "drone_port"; mode: DroneMode; channel: number };

/** Machines whose settings can be copied and pasted. */
export const CONFIGURABLE: ReadonlySet<MachineType> = new Set([
  ...(["assembler", "refinery", "manufacturer", "smart_splitter", "drone_port"] as const),
]);

/** The settings on the suit's clipboard (one for the whole session, like a real clipboard). */
export const configClipboard: { value: MachineConfig | null } = { value: null };

/** A machine's settings, or why there is nothing to copy. */
export function copyConfig(m: MachineState): MachineConfig | string {
  if (m.type === "assembler" || m.type === "refinery")
    return m.recipe ? { type: m.type, recipe: m.recipe } : "Sin receta que copiar";
  if (m.type === "manufacturer") return m.recipe ? { type: m.type, recipe: m.recipe } : "Sin receta que copiar";
  if (m.type === "smart_splitter") return { type: "smart_splitter", filters: m.filters ?? ["any", "any", "any"] };
  if (m.type === "drone_port") return { type: "drone_port", mode: m.droneMode ?? "send", channel: m.channel ?? 1 };
  return `${MACHINES[m.type].name}: no tiene configuración`;
}

/** The messages that give machine `m` the settings `cfg`, or why they do not fit it. */
export function pasteConfig(cfg: MachineConfig | null, m: MachineState): ClientMsg[] | string {
  if (!cfg) return "No hay ninguna configuración copiada";
  if (cfg.type !== m.type) return `La configuración copiada es de un ${MACHINES[cfg.type].name.toLowerCase()}`;
  const id = m.id;
  if (cfg.type === "assembler" || cfg.type === "refinery" || cfg.type === "manufacturer")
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
