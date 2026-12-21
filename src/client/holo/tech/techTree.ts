import {
  isTechId,
  TECH_BY_ID,
  TECHS,
  type TechDef,
  type TechId,
  type TechState,
  techAvailable,
  techDone,
  techFraction,
} from "../../../shared/data/tech";
import { type MsgKey, t as op, t as tr } from "../../../shared/i18n/t";
import { frontier } from "../../operator/catalog";
import { C, type HoloUI } from "../HoloUI";
import { pct } from "./techText";

/** Node size and grid of the tree (left column of the page, x 24..628: five columns before the preview frame). */
const NW = 108;
const NH = 74;
const X0 = 24;
const Y0 = 140;
const DX = 124;
const DY = 104;
const DONE = C.ok;
const LOCKED = "rgba(150,170,180,0.4)";

export type TechMark = "done" | "active" | "available" | "locked";

export function techMark(s: TechState, id: TechId): TechMark {
  if (techDone(s, id)) return "done";
  if (s.active === id) return "active";
  return techAvailable(s, id) ? "available" : "locked";
}

const colorOf = (m: TechMark) => (m === "done" ? DONE : m === "locked" ? LOCKED : C.cyan);
const STATE: Record<TechMark, MsgKey> = {
  done: "holoGuide.tDone",
  active: "holoGuide.nActive",
  available: "holoGuide.tAvail",
  locked: "holoGuide.tLocked",
};
const at = (t: TechDef) => ({ x: X0 + t.col * DX, y: Y0 + t.row * DY });

/** Dependency lines (behind the nodes): green once done, cyan where the next step is open, grey further on. */
function links(ui: HoloUI, s: TechState, tree: TechDef["tree"], visible: (id: TechId) => boolean) {
  const g = ui.ctx;
  for (const t of TECHS.filter((x) => x.tree === tree && visible(x.id)))
    for (const r of t.requires.filter((id) => TECH_BY_ID[id].tree === tree && visible(id))) {
      const a = at(TECH_BY_ID[r]);
      const b = at(t);
      const [x1, y1, x2, y2] = [a.x + NW, a.y + NH / 2, b.x, b.y + NH / 2];
      const xm = (x1 + x2) / 2;
      const mark = techMark(s, t.id);
      g.strokeStyle = mark === "done" ? DONE : techDone(s, r) ? C.cyan : LOCKED;
      g.lineWidth = mark === "locked" ? 1.5 : 2.5;
      g.setLineDash(techDone(s, r) ? [] : [6, 5]);
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(xm, y1);
      g.lineTo(xm, y2);
      g.lineTo(x2, y2);
      g.stroke();
    }
  g.setLineDash([]);
}

/** One node: state color, name, state line and (started) a progress bar; the picked one is bracketed. */
function node(ui: HoloUI, s: TechState, t: TechDef, picked: boolean, time: number) {
  const { x, y } = at(t);
  const mark = techMark(s, t.id);
  const color = colorOf(mark);
  const hot = ui.region(`node:${t.id}`, x, y, NW, NH);
  const glow = mark === "active" ? 0.18 + 0.08 * Math.sin(time * 4) : mark === "done" ? 0.12 : 0.05;
  const tint = mark === "done" ? `rgba(109,255,176,${glow})` : `rgba(79,224,255,${hot ? glow + 0.08 : glow})`;
  ui.fill(x, y, NW, NH, mark === "locked" ? "rgba(120,140,150,0.07)" : tint);
  ui.stroke(x, y, NW, NH, color, mark === "active" || picked ? 2.5 : 1.5);
  if (picked) ui.brackets(x - 5, y - 5, NW + 10, NH + 10, C.text, 10, 2);
  ui.fill(x, y, 5, NH, color);
  ui.wrap(t.name, x + 12, y + 20, NW - 16, 15, { size: 12, bold: true, color: mark === "locked" ? C.dim : C.text });
  const share = techFraction(s, t.id);
  const state =
    mark === "active" || (mark === "available" && share > 0)
      ? `${tr(STATE[mark] as never)} · ${pct(share)}`
      : tr(STATE[mark] as never);
  ui.text(state, x + 12, y + NH - 14, { size: 10, bold: true, color });
  if (share > 0 && share < 1) ui.bar(x + 5, y + NH - 4, NW - 5, 4, share, color);
}

/** The whole tree with its legend, in the page's left column. */
export function drawTree(ui: HoloUI, s: TechState, picked: TechId, time: number, all = false) {
  // Two pages of one tree: the main one, and the petrochemical industry that hangs from "Refinado y Gases".
  const tree = TECH_BY_ID[picked].tree;
  const visible = (id: TechId) => all || id === picked || frontier(s, id) || TECH_BY_ID[picked].requires.includes(id);
  links(ui, s, tree, visible);
  for (const t of TECHS.filter((x) => x.tree === tree && visible(x.id))) node(ui, s, t, t.id === picked, time);
  const other = tree ? "logistics" : "oil_survey";
  const turn = tree ? `‹ ${tr("petro.treeMain")}` : `${tr("petro.treePetro")} ›`;
  if (visible(other)) ui.button(`node:${other}`, turn, 452, 628, 176, 28, true, tree ? C.cyan : "#ffd24a", 12);
  if (!s.sandbox)
    ui.button("catalog", all ? op("operator.myStage") : op("operator.showAll"), 458, 94, 170, 30, true, C.cyan, 13);
  const legend: Array<[MsgKey, string]> = [
    ["holoGuide.nLegDone", DONE],
    ["holoGuide.nLegActive", C.cyan],
    ["holoGuide.nLegLocked", LOCKED],
  ];
  legend.forEach(([name, color], i) => {
    const x = 36 + i * 136;
    ui.fill(x, 636, 14, 14, color);
    ui.text(tr(name as never), x + 22, 644, { size: 13, color: C.dim });
  });
}

/** Tree clicks: the technology a node stands for. */
export function nodeClick(id: string): TechId | null {
  const tech = id.startsWith("node:") ? id.slice(5) : null;
  return isTechId(tech) ? tech : null;
}
