import type { ItemId } from "../../../../shared/data/items";
import { MACHINES, type MachineType } from "../../../../shared/data/machines";
import { t } from "../../../../shared/i18n/t";
import { drillsOre, millTypes } from "../../../../shared/mills/cycles";
import type { Inventory, MachineState } from "../../../../shared/net/protocol";
import { LABS } from "../../../../shared/physics/catalog";
import { fuelsFor } from "../../../../shared/refining/machines";
import { C } from "../../HoloUI";
import type { HoloContext } from "../context";
import { units } from "../machine/common";

/** How many each transfer moves: 1, 10 or 50 at a time, half of what there is, or all of it (the default). */
export type BatchMode = "1" | "10" | "50" | "half" | "all";
const MODES: Array<[BatchMode, string, number]> = [
  ["1", "×1", 36],
  ["10", "×10", 36],
  ["50", "×50", 36],
  ["half", "½", 36],
  ["all", "", 48],
];

/** The lot picked on any machine page; kept while playing (every machine, every time the menu opens). */
export const batch: { mode: BatchMode } = { mode: "all" };

/** Machines whose page moves items to or from the inventory: they show the lot bar. */
export const BATCH_TYPES: ReadonlySet<MachineType> = new Set<MachineType>([
  ...(Object.keys(LABS) as MachineType[]),
  "extractor",
  "excavator",
  "extractor2",
  "extractor3",
  ...millTypes,
  "generator",
  "smelter",
  "storage",
  "storage2",
  "storage3",
  "storage4",
  "assembler",
  "turbine",
  "thermal",
  "refinery",
  "reactor",
  "fusion",
  "annihilator",
  "manufacturer",
]);

/**
 * How many a transfer moves with lot `mode` when `available` can go and there is room for `space`: undefined for
 * "all" (the server moves all that fits), at least one for "half" when there is any, never more than either.
 */
export function batchAmount(mode: BatchMode, available: number, space = Infinity): number | undefined {
  if (mode === "all") return undefined;
  const want = mode === "half" ? Math.max(1, Math.floor(available / 2)) : Number(mode);
  return Math.max(0, Math.min(want, available, space));
}

/** What `op` could move on this machine, as the page sees it: [what there is to move, room for it]. */
export function transferRoom(op: string, m: MachineState, item: ItemId | null, inv: Inventory): [number, number] {
  const cap = MACHINES[m.type].capacity;
  if (op === "take") return [drillsOre(m.type) ? Math.floor(m.stored) : units(m.output), Infinity];
  if (op === "withdraw") return [item ? (m.items[item] ?? 0) : 0, Infinity];
  const have = item ? (inv[item] ?? 0) : 0;
  if (op === "fuel") return [have, cap - fuelsFor(m.type).reduce((n, f) => n + (m.fuel[f] ?? 0), 0)];
  if (op === "store") return [have, cap - units(m.items)];
  return [have, cap - (m.type === "smelter" ? units(m.input) : item ? (m.input[item] ?? 0) : 0)];
}

/**
 * The lot on a button's label: "" for all, "½" for half, else how many it will really move ("×10", or "×4" when
 * only 4 fit). `RECOGER ×n` labels use `batchTake` instead: always the number.
 */
export function batchTag(op: string, m: MachineState, item: ItemId | null, inv: Inventory): string {
  if (batch.mode === "all") return "";
  if (batch.mode === "half") return "½";
  return `×${batchAmount(batch.mode, ...transferRoom(op, m, item, inv)) || batch.mode}`;
}

/** CARGAR's label on a narrow button, and its text size: "CARGAR (697)", or "CARGAR ×50 (697)" a little smaller. */
export const loadLabel = (tag: string, have: number): [string, number] =>
  tag ? [t("holoPagesMore.loadTag", { tag, n: have }), 14] : [t("holoPagesMore.load", { n: have }), 20];

/** How many RECOGER takes with the lot (`made`: all there is). */
export const batchTake = (made: number) => batchAmount(batch.mode, made) ?? made;

/** The `count` a click sends: undefined for all, null when nothing would move (the click does nothing). */
export function batchCount(
  op: string,
  m: MachineState,
  item: ItemId | null,
  inv: Inventory,
): number | null | undefined {
  const n = batchAmount(batch.mode, ...transferRoom(op, m, item, inv));
  return n === 0 ? null : n;
}

/** LOTE: [×1] [×10] [×50] [½] [TODO], on the title row (clear of COPIAR CONFIG at 392 and of the status bar). */
export function batchBar(c: HoloContext, m?: MachineState) {
  if (m && !BATCH_TYPES.has(m.type)) return;
  const { ui } = c;
  ui.text(t("holoPagesMore.batch"), 178, 151, { size: 13, bold: true, align: "right", color: C.dim });
  let x = 182;
  for (const [mode, text, w] of MODES) {
    const on = batch.mode === mode;
    const hot = ui.region(`batch:${mode}`, x, 134, w, 24);
    ui.fill(x, 134, w, 24, on ? "rgba(79,224,255,0.3)" : hot ? "rgba(79,224,255,0.14)" : "rgba(79,224,255,0.04)");
    ui.stroke(x, 134, w, 24, on ? C.cyan : C.faint, on ? 2 : 1);
    ui.text(mode === "all" ? t("holoPagesMore.batchAll") : text, x + w / 2, 151, {
      size: 13,
      bold: true,
      align: "center",
      color: on ? C.text : C.dim,
    });
    x += w + 3;
  }
}

/** A click on the lot bar: picks the lot (true), or false if it was not one. */
export function batchClick(id: string): boolean {
  const mode = MODES.find(([b]) => `batch:${b}` === id)?.[0];
  if (mode) batch.mode = mode;
  return !!mode;
}
