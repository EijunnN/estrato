import { ITEMS, type ItemId } from "../../../../shared/data/items";
import { MACHINES, STANDBY_TYPES } from "../../../../shared/data/machines";
import { SMELTING, smeltRecipe } from "../../../../shared/data/production/smelting";
import { t } from "../../../../shared/i18n/t";
import { drillsOre, richness } from "../../../../shared/mills/cycles";
import type { MachineState } from "../../../../shared/net/protocol";
import { speedMult } from "../../../../shared/overclock/overclock";
import { coverage, type NetworkStats } from "../../../../shared/rules/network";
import { cycleOf } from "../../../../shared/rules/production";
import { petroClick } from "../../../petro/networkPage";
import { CONFIGURABLE, configClipboard } from "../../../quick/machineConfig";
import { C, type HoloUI } from "../../HoloUI";
import type { HoloAction } from "../../pageTypes";
import type { HoloContext } from "../context";

/** A compact button (the standard one is too big for the title row). */
function small(ui: HoloUI, id: string, text: string, x: number, y: number, w: number, on: boolean, accent = C.cyan) {
  const hot = ui.region(id, x, y, w, 26) && on;
  ui.fill(x, y, w, 26, hot ? accent : on ? "rgba(79,224,255,0.12)" : "rgba(120,140,150,0.08)");
  ui.stroke(x, y, w, 26, on ? accent : "rgba(150,170,180,0.35)");
  ui.text(text, x + w / 2, y + 14, {
    size: 13,
    bold: true,
    align: "center",
    color: hot ? "#02131a" : on ? C.text : C.dim,
  });
}

/**
 * The machine page's quick controls: PAUSAR / REANUDAR in the status bar of machines that can be paused, and
 * COPIAR CONFIG / PEGAR CONFIG by the title of those whose settings can be copied (assembler, smart splitter,
 * drone port).
 */
export function machineControls(c: HoloContext, m: MachineState) {
  const { ui } = c;
  if (STANDBY_TYPES.has(m.type)) {
    const label = m.standby ? t("holoPagesMore.resume") : t("holoPagesMore.pause");
    ui.button("op:toggle_standby", label, 486, 174, 140, 40, true, m.standby ? C.ok : C.amber);
  }
  if (!CONFIGURABLE.has(m.type)) return;
  const held = configClipboard.value;
  small(ui, "cfg:copy", t("holoPagesMore.copyCfg"), 392, 134, 118, true);
  small(ui, "cfg:paste", t("holoPagesMore.pasteCfg"), 514, 134, 118, held?.type === m.type, C.ok);
}

/** A click on one of the quick controls, as a wrist-menu action (undefined: not one of them). */
export function controlClick(id: string, m: number, c?: HoloContext): HoloAction | undefined {
  const petro = petroClick(id, m, c);
  if (petro !== undefined) return petro;
  if (id === "cfg:copy") return { t: "copyConfig", id: m };
  if (id === "cfg:paste") return { t: "pasteConfig", id: m };
  return undefined;
}

const per = (seconds: number, n: number) => Math.round((60 / seconds) * n * 10) / 10;
const list = (rows: Array<[ItemId, number]>) => rows.map(([item, n]) => `${n} ${ITEMS[item].short}`).join(" + ");

/**
 * Nominal rates per minute of an extractor, smelter, assembler or manufacturer: what goes in and what comes out at full power,
 * and how fast it really runs when its network falls short (or that it is paused).
 */
export function rateLine(m: MachineState, net: NetworkStats): string | null {
  let rows: { ins: Array<[ItemId, number]>; out: [ItemId, number] } | null = null;
  const speed = speedMult(m); // cores (overclock)
  if (drillsOre(m.type))
    rows = { ins: [], out: [m.ore ?? "ferrite_ore", MACHINES[m.type].rate * richness(m.type, m.node) * 60 * speed] };
  else if (m.type === "smelter") {
    const r = smeltRecipe(m.recipe) ?? SMELTING[0];
    if (r)
      rows = {
        ins: [[r.input, per(r.seconds / speed, r.inCount)]],
        out: [r.output, per(r.seconds / speed, r.outCount)],
      };
  } else if (m.type === "assembler" || m.type === "manufacturer") {
    const r = cycleOf(m);
    if (r)
      rows = {
        ins: r.uses.map(([item, n]): [ItemId, number] => [item, per(r.seconds / speed, n)]),
        out: [r.makes[0], per(r.seconds / speed, r.makes[1])],
      };
  }
  if (!rows) return null;
  const out = list([rows.out]);
  const nominal = rows.ins.length
    ? t("holoPagesMore.rateInOut", { ins: list(rows.ins), out })
    : t("holoPagesMore.rateOut", { out });
  if (m.standby) return t("holoPagesMore.rateStandby", { rate: nominal });
  const share = coverage(net);
  return m.working && share < 1
    ? t("holoPagesMore.rateGrid", { rate: nominal, pct: Math.round(share * 100) })
    : nominal;
}
