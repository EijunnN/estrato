import { type ItemId, isItemId } from "../data/items";
import { MACHINES, type MachineType } from "../data/machines";
import { t } from "../i18n/t";
import type { MachineState } from "../net/protocol";
import { isBigTank } from "../petro/types";
import { isStore } from "../storage/types";
import type { Cmp, LogicCfg } from "./fields";

/** The logic network: sensors publish a signal on one of CHANNELS light channels; switches and signs listen to one. */
export const LOGIC = {
  CHANNELS: 8,
  /** A sensor or sign reads the nearest storage, tank or battery within this distance (m). */
  LINK_RADIUS: 12,
  TEXT_MAX: 28,
} as const;

export const LOGIC_TYPES: ReadonlySet<MachineType> = new Set(["logic_sensor", "power_switch", "sign_panel"] as const);
const CMPS: readonly Cmp[] = ["<", ">", "="];

/** What a piece starts with: a sensor warns under 30 % on channel 1; a switch works by hand; a sign shows its text. */
export const defaultLogic = (type: MachineType): LogicCfg => ({
  ch: type === "logic_sensor" ? 1 : 0,
  cmp: "<",
  value: 30,
  pct: true,
  item: null,
  invert: false,
  metric: false,
});

/** Settings from the network or a save, cleaned up over `prev` (bad fields keep their old value). */
export function sanitizeLogic(type: MachineType, raw: unknown, prev: LogicCfg = defaultLogic(type)): LogicCfg {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof LogicCfg, unknown>>;
  const ch = typeof r.ch === "number" && Number.isInteger(r.ch) ? r.ch : prev.ch;
  const value = typeof r.value === "number" && Number.isFinite(r.value) ? r.value : prev.value;
  const pct = typeof r.pct === "boolean" ? r.pct : prev.pct;
  return {
    ch: Math.max(type === "logic_sensor" ? 1 : 0, Math.min(LOGIC.CHANNELS, ch)),
    cmp: CMPS.includes(r.cmp as Cmp) ? (r.cmp as Cmp) : prev.cmp,
    value: Math.max(0, Math.min(pct ? 100 : 99999, Math.round(value))),
    pct,
    item: r.item === null ? null : isItemId(r.item) ? r.item : prev.item,
    invert: typeof r.invert === "boolean" ? r.invert : prev.invert,
    metric: typeof r.metric === "boolean" ? r.metric : prev.metric,
  };
}

/** A sign's text: one line, printable, trimmed to TEXT_MAX. */
export const sanitizeText = (raw: unknown): string =>
  String(typeof raw === "string" ? raw : "")
    .replace(/[^\p{L}\p{N} _\-.,:;!?%/+*#()<>=]/gu, "")
    .trim()
    .slice(0, LOGIC.TEXT_MAX);

/** Machines a sensor or a sign can read. */
export const readable = (m: Pick<MachineState, "type">) =>
  isStore(m.type) || isBigTank(m.type) || m.type === "fluid_tank" || m.type === "battery" || m.type === "battery_bank";

/** The batteries of a power network, together (MJ). */
export interface GridCharge {
  stored: number;
  store: number;
}

/** What a storage, tank or battery holds and can hold, in its own unit (one `item` of a storage, or everything). */
export function contentOf(m: MachineState, item: ItemId | null): [held: number, room: number] {
  const def = MACHINES[m.type];
  if (isStore(m.type)) {
    const all = Object.values(m.items).reduce((n, v) => n + (v ?? 0), 0);
    return [item ? (m.items[item] ?? 0) : all, def.capacity];
  }
  if (isBigTank(m.type) || m.type === "fluid_tank") return [m.water, def.tank];
  return [m.charge ?? 0, def.capacity];
}

/** What a sensor reads now: its linked machine, else the batteries of its network; null when it has nothing to read. */
export function measure(cfg: LogicCfg, target: MachineState | undefined, grid: GridCharge | null): number | null {
  const [held, room] = target ? contentOf(target, cfg.item) : grid ? [grid.stored, grid.store] : [0, 0];
  if (room <= 0) return null;
  return cfg.pct ? (held / room) * 100 : held;
}

/** Does a reading meet the condition? ("=" allows half a unit either way.) */
export const holds = (cfg: Pick<LogicCfg, "cmp" | "value">, v: number) =>
  cfg.cmp === "<" ? v < cfg.value : cfg.cmp === ">" ? v > cfg.value : Math.abs(v - cfg.value) < 0.5;

/** The unit a reading is in. */
export const unitOf = (cfg: Pick<LogicCfg, "pct">, target?: Pick<MachineState, "type">) =>
  cfg.pct
    ? "%"
    : target && (isBigTank(target.type) || target.type === "fluid_tank")
      ? "L"
      : target && isStore(target.type)
        ? "u"
        : "MJ";

/** "Batería < 30 %", "Red eléctrica > 50 MJ": a sensor's condition in words. */
export function describe(cfg: LogicCfg, target: Pick<MachineState, "type"> | undefined, itemName?: string): string {
  if (cfg.metric && target && isBigTank(target.type)) return t("petro.followAlarm");
  const what = target
    ? cfg.item && isStore(target.type)
      ? itemName
      : MACHINES[target.type].name
    : t("status.gridName");
  return `${what ?? t("status.storeName")} ${cfg.cmp} ${cfg.value} ${unitOf(cfg, target)}`;
}
