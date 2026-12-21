import { ALTS } from "../../../shared/capsules/alts";
import { codexOf, type Link, type Use } from "../../../shared/codex/itemCodex";
import type { Source } from "../../../shared/codex/sources";
import { ITEMS, type ItemId } from "../../../shared/data/items";
import { TECH_BY_ID, techDone } from "../../../shared/data/tech";
import { isPump } from "../../../shared/engineering/power";
import { t } from "../../../shared/i18n/t";
import { altBadge, altOpen } from "../../frontier/frontierState";
import { pumpCard } from "../engineering/pump";
import { C, type HoloUI } from "../HoloUI";
import { label } from "../pages/chrome";
import { type HoloContext, kindTag } from "../pages/context";
import type { ScrollList } from "../pages/scroll/scrollList";

function chain(ui: HoloUI, groups: Link[][], item: ItemId) {
  const units = groups.flatMap((group, i) =>
    group.map((l, j) => ({ ...l, sep: j ? "+" : i ? "→" : "", width: Math.max(7, l.text.length + 2) })),
  );
  const scale = (740 - 24 * (units.length - 1)) / units.reduce((n, u) => n + u.width, 0);
  let x = 36;
  for (const u of units) {
    if (u.sep) {
      ui.text(u.sep, x + 12, 276, { size: 17, align: "center", color: C.dim });
      x += 24;
    }
    const w = scale * u.width;
    const live = u.item && u.item !== item;
    const hot = live && ui.region(`codex:${u.item}`, x, 252, w, 48);
    ui.fill(x, 252, w, 48, hot ? "#185a68" : "rgba(65,185,209,.11)");
    ui.text(u.text, x + w / 2, 276, {
      size: 17,
      bold: true,
      color: live ? C.cyan : C.text,
      align: "center",
      maxW: w - 8,
    });
    x += w;
  }
}
function sourceCard(c: HoloContext, s: Source, y: number) {
  const { ui } = c;
  const alt = s.alt ? ALTS.find((a) => a.name === s.alt)?.id : undefined;
  const had = !alt || altOpen(alt, c.tech.sandbox);
  const unlocked = had && (!s.techId || techDone(c.tech, s.techId));
  const color = unlocked ? C.ok : C.amber;
  ui.fill(36, y, 740, 161, "rgba(2,21,32,.58)");
  ui.fill(36, y, 3, 161, color);
  const title = s.alt ? `${s.title} · ${s.alt}` : s.byproduct ? t("holo.cxByproduct", { title: s.title }) : s.title;
  ui.text(title, 54, y + 24, { size: 20, bold: true, maxW: s.kind === "world" ? 700 : 450 });
  if (s.alt) altBadge(ui, 36, y, 740, had);
  if (s.kind === "world") {
    ui.text(t("holo.cxGather"), 54, y + 65, { size: 16, color });
    return;
  }
  const rate = Number(s.rate?.toFixed(1));
  ui.text(t("holo.cxPerCycle", { count: s.count, rate }), 758, y + 24, { size: 17, color: C.text, align: "right" });
  const ingredients = s.ingredients.map((i) => ({ item: i.item, text: `${i.count} × ${ITEMS[i.item].short}` }));
  if (s.fluid) ingredients.push({ item: s.fluid.machineItem, text: `${s.fluid.litres} L · ${s.fluid.name}` });
  const w = 704 / Math.max(1, ingredients.length);
  ingredients.forEach(({ item, text }, i) => {
    const x = 54 + i * w;
    const hot = ui.region(`codex:${item}`, x, y + 43, w - 6, 34);
    ui.fill(x, y + 43, w - 6, 34, hot ? "#185a68" : "rgba(84,200,233,.08)");
    ui.itemIcon(item, x + 4, y + 46, 28);
    ui.text(text, x + 37, y + 60, { size: 16, maxW: w - 48, color: C.cyan });
  });
  const lock = s.techId ? ` · ${TECH_BY_ID[s.techId].name}` : "";
  const need = had ? t("holo.cxNeedsResearch", { lock }) : t("holo.cxAltRecipe");
  ui.text(unlocked ? t("holo.cxAvailable", { lock }) : need, 54, y + 94, { size: 16, color });
  const name = s.machineItem ? ITEMS[s.machineItem].name : t("holo.cxInQ");
  ui.button(
    s.recipe ? `recipe-go:${s.recipe}` : `kit:${s.machineItem}`,
    t("holo.cxCraftName", { name: name.toUpperCase() }),
    54,
    y + 112,
    412,
    38,
    true,
    C.cyan,
    16,
  );
  if (s.techId) ui.button(`research-go:${s.techId}`, t("holo.cxViewTech"), 480, y + 112, 278, 38, true, color, 16);
}
function destination(u: Use, item: ItemId) {
  if (u.techId) return `research-go:${u.techId}`;
  if (u.phase) return `cargo-go:${u.phase}`;
  if (u.recipe) return `recipe-go:${u.recipe}`;
  if (u.item && u.item !== item) return `codex:${u.item}`;
  if (ITEMS[item].slot) return "wear-go";
  return `kit:${item}`;
}

import { t as op } from "../../../shared/i18n/t";
export function codexView(c: HoloContext, item: ItemId, list: ScrollList) {
  const { ui } = c;
  const def = ITEMS[item],
    entry = codexOf(item);
  ui.itemIcon(item, 220, 110, 64);
  ui.text(def.name.toUpperCase(), 316, 125, { size: 30, bold: true, maxW: 654 });
  ui.text(entry.summary, 316, 168, { size: 18, maxW: 918 });
  ui.text(t("holo.cxInStock", { kind: kindTag(def, true), n: c.inventory[item] ?? 0 }), 1244, 125, {
    size: 16,
    color: C.cyan,
    align: "right",
  });
  label(ui, t("holo.cxHow"), 36, 220);
  ui.button(`plan:${item}`, op("operator.plan"), 532, 198, 226, 36, true, C.cyan, 16);
  chain(ui, entry.steps, item);
  for (const [i, s] of entry.sources.entries()) sourceCard(c, s, 318 + i * 173);
  if (isPump(item)) pumpCard(ui, item);
  label(ui, t("holo.cxUses", { n: entry.uses.length }), 808, 220);
  const start = list.fit(item, entry.uses.length, 7);
  entry.uses.slice(start, start + 7).forEach((u, i) => {
    const y = 252 + i * 58;
    const hot = ui.region(destination(u, item), 808, y, 410, 54);
    ui.fill(808, y, 410, 54, hot ? "#185a68" : "rgba(3,27,39,.55)");
    if (u.item) ui.itemIcon(u.item, 816, y + 7, 40);
    ui.text(u.label, 868, y + 18, { size: 17, bold: true, maxW: 318 });
    ui.text(u.detail, 868, y + 39, { size: 14, color: C.dim, maxW: 318 });
    ui.text("›", 1194, y + 26, { size: 24, color: C.cyan });
  });
  list.draw(ui);
}
