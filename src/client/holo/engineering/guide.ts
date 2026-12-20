import { ITEMS, type ItemId } from "../../../shared/data/items";
import { TECH_BY_ID, techDone } from "../../../shared/data/tech";
import { advice, planFor, power, sourceAt, sources, supply } from "../../../shared/engineering/power";
import { t } from "../../../shared/i18n/t";
import { drawGuideAnim } from "../guide/guideAnim";
import { C } from "../HoloUI";
import { drawPreviewFrame } from "../pages/chrome";
import type { HoloContext } from "../pages/context";
import { example, questions } from "./topics";

function flow({ ui, time }: HoloContext, items: ItemId[], left: number, y: number, width: number) {
  const stride = width / items.length;
  items.forEach((id, i) => {
    const x = left + (i + 0.5) * stride;
    const hot = ui.region(`codex:${id}`, x - 60, y, 120, 104);
    if (hot) ui.fill(x - 60, y, 120, 104, "#164252");
    ui.itemIcon(id, x - 33, y + 4, 66);
    ui.text(ITEMS[id].name, x, y + 88, { size: 15, bold: true, align: "center", maxW: stride - 8, color: C.cyan });
    if (!i) return;
    const start = x - stride + 42,
      w = stride - 84;
    ui.fill(start, y + 36, w, 2, "#258699");
    ui.fill(start + (time % 1) * w, y + 34, 6, 6, C.ok);
    ui.text("›", x - 44, y + 36, { size: 24, color: C.cyan });
  });
}
function electricity(c: HoloContext) {
  const { ui, sel, tech } = c;
  const m = sourceAt(sel.source);
  const step = Math.floor(550 / sources.length);
  sources.forEach((s, i) => {
    const y = 104 + i * step,
      active = m === s;
    const hot = ui.region(`source:${i}`, 342, y, 292, step - 2);
    ui.fill(342, y, 292, step - 2, active ? "#124456" : hot ? "#103443" : "#071d2b");
    ui.fill(342, y, 3, step - 2, active ? C.cyan : C.faint);
    ui.itemIcon(s.item, 352, y + 2, step - 6);
    ui.text(s.name, 398, y + 12, { size: 16, bold: true, maxW: 218 });
    ui.text(power(s.outputKW), 398, y + 30, { size: 15, color: C.ok, bold: true });
    const lock = planFor(s.item)?.tech;
    ui.text(lock && !techDone(tech, lock) ? t("holoPages.locked") : t("engineering.available"), 624, y + 30, {
      size: 11,
      color: lock && !techDone(tech, lock) ? C.amber : C.dim,
      align: "right",
    });
  });
  drawPreviewFrame(ui, t("engineering.peak"));
  const id = m.item,
    lock = planFor(id)?.tech;
  ui.text(m.name, 924, 124, { size: 24, bold: true, maxW: 314 });
  ui.text(power(m.outputKW), 924, 168, { size: 34, bold: true, color: C.ok });
  ui.text(t("engineering.needs"), 924, 210, { size: 13, color: C.dim, bold: true });
  ui.wrap(supply(m.type), 924, 237, 310, 21, { size: 16 });
  ui.text(lock ? TECH_BY_ID[lock].name : t("engineering.initial"), 924, 301, {
    size: 16,
    maxW: 310,
    color: C.amber,
  });
  ui.button(`codex:${id}`, t("engineering.codex"), 924, 334, 143, 46, true, C.cyan, 15);
  ui.button(`kit:${id}`, t("engineering.craft"), 1076, 334, 162, 46, true, C.ok, 15);
  flow(c, [id, "cable", "extractor"], 652, 399, 586);
  const grid = c.map?.monitor?.alerts.find((a) => a.grid)?.grid;
  const tip = grid
    ? advice(tech, grid.demandKW - grid.capacityKW)
    : m.type === "generator"
      ? t("engineering.wire")
      : ITEMS[id].description;
  ui.wrap(tip, 660, 524, 570, 19, { size: 15 });
  ui.button(
    lock && !techDone(tech, lock) ? `research-go:${lock}` : m.rate ? "installation" : "guide:0",
    lock && !techDone(tech, lock) ? t("holo.cxViewTech") : m.rate ? t("engineering.steam") : t("engineering.connect"),
    656,
    598,
    582,
    46,
    true,
    C.cyan,
    16,
  );
}

export function needs(c: HoloContext, index: number) {
  const { ui, tech } = c;
  ui.fill(22, 90, 1236, 572, "rgba(3,16,26,.97)");
  ui.text(t("engineering.questions"), 38, 116, { size: 15, color: C.cyan, bold: true });
  questions.forEach((key, i) => {
    const y = 136 + i * 45;
    const hot = ui.region(`need:${i}`, 32, y, 296, 41);
    ui.fill(32, y, 296, 41, i === index ? "#174559" : hot ? "#133142" : "#081f2d");
    ui.text(t(key), 44, y + 21, { size: 16, maxW: 272, bold: true, color: i === index ? C.cyan : C.text });
  });
  ui.button("manual", t("engineering.manual"), 32, 550, 296, 44, true, C.amber, 15);
  ui.button("lookup", t("holoGuide.gLookup"), 32, 604, 296, 44, true, C.cyan, 14);
  if (!index) return electricity(c);
  const { items, steps } = example(index);
  ui.text(t(questions[index]!), 374, 122, { size: 23, bold: true });
  if (index === 1) {
    ui.ctx.save();
    ui.ctx.translate(460, 145);
    ui.ctx.scale(0.82, 0.82);
    drawGuideAnim(ui.ctx, "steam", c.time, ui.icons, { x: 0, y: 0, w: 820, h: 330 });
    ui.ctx.restore();
  } else flow(c, items, 368, 208, 840);
  steps.forEach((s, i) => {
    const y = (index === 1 ? 438 : 370) + i * (index === 1 ? 49 : 78);
    ui.text(`0${i + 1}`, 378, y, { size: 16, bold: true, color: C.amber });
    ui.wrap(s, 418, y, 795, 20, { size: 16 });
  });
  const kit = items.find((id) => planFor(id))!;
  const locked = items.map((id) => planFor(id)?.tech).find((k) => k && !techDone(tech, k));
  if (locked)
    ui.button(`research-go:${locked}`, `K · ${TECH_BY_ID[locked].name}`, 374, 598, 328, 46, true, C.amber, 16);
  else ui.button(`kit:${kit}`, `${t("engineering.craft")} · ${ITEMS[kit].name}`, 374, 598, 328, 46, true, C.ok, 15);
  const link = index === 5 ? "drone_port" : index === 6 ? "pump2" : items.at(-1)!;
  ui.button(`codex:${link}`, `${ITEMS[link].name} ›`, 718, 598, 222, 46, true, C.cyan, 15);
  ui.button(
    index === 8 ? "codex:extractor3" : index === 1 ? "codex:pump" : "electricity",
    index === 8 ? ITEMS.extractor3.name : index === 1 ? t("engineering.pump") : t("engineering.electricity"),
    956,
    598,
    248,
    46,
    true,
    C.cyan,
    15,
  );
}
