import { ITEMS } from "../../../../shared/data/items";
import { CATEGORIES, type Recipe, type RecipeCategory } from "../../../../shared/data/recipes";
import { recipeUnlocked, TECH_BY_ID } from "../../../../shared/data/tech";
import { badge } from "../../../../shared/engineering/power";
import { t } from "../../../../shared/i18n/t";
import { catalog } from "../../../operator/catalog";
import { C } from "../../HoloUI";
import { label } from "../chrome";
import { affordable, type HoloContext, searchMatch } from "../context";
import { ScrollList } from "../scroll/scrollList";

/** The research a recipe still waits for (null: it can be made). */
export const lockedBy = (r: Recipe, c: Pick<HoloContext, "tech">) =>
  r.tech && !recipeUnlocked(r, c.tech) ? TECH_BY_ID[r.tech] : null;

export const catName = (id: RecipeCategory) => (CATEGORIES.find((k) => k.id === id)?.name ?? "").toUpperCase();

/** Blueprint cards: this tall, one every STRIDE px, in a column that never reaches the footer (y 136..656). */
const CARD = { x: 272, w: 340, h: 92 };
const STRIDE = 102;
export const BLUEPRINTS = new ScrollList("plans", { x: CARD.x, y: 136, w: CARD.w, h: 520 });
const VISIBLE = Math.floor((BLUEPRINTS.box.h + STRIDE - CARD.h) / STRIDE);

/** PLANOS: the category's (or the search's) blueprints, scrolled by the wheel or ▲ / ▼ when they don't all fit. */
export function blueprints(c: HoloContext) {
  const { ui, sel } = c;
  const cat = CATEGORIES.find((k) => k.id === sel.category);
  label(
    ui,
    sel.search
      ? t("holoPages.results", { q: sel.search.toUpperCase() })
      : t("holoPages.plansIn", { cat: catName(sel.category) }),
    276,
    110,
  );
  const list = catalog(sel, c.tech);
  const first = BLUEPRINTS.fit(sel.search ? `?${sel.search}` : sel.category, list.length, VISIBLE);
  if (!list.length) {
    ui.stroke(272, 136, 360, 120, C.faint);
    for (let k = 0; k < 14; k++) ui.fill(280 + k * 25, 140, 10, 112, "rgba(255,192,74,0.05)");
    ui.wrap(sel.search ? t("holoPages.noMatch") : (cat?.soon ?? t("holoPages.noPlans")), 292, 180, 320, 26, {
      size: 18,
      color: C.amber,
    });
    return;
  }
  for (const [i, r] of list.slice(first, first + VISIBLE).entries()) card(c, r, CARD.x, 136 + i * STRIDE);
  BLUEPRINTS.draw(ui);
  const below = 136 + list.length * STRIDE;
  if (cat?.soon && !sel.search && below < 590) ui.text(cat.soon, 276, below + 20, { size: 14, color: C.amber });
}

function card(c: HoloContext, r: Recipe, x: number, y: number) {
  const { ui, sel } = c;
  const def = ITEMS[r.output];
  const right = x + CARD.w - 16;
  const active = r.id === sel.recipe;
  const hot = ui.region(`recipe:${r.id}`, x, y, CARD.w, CARD.h);
  ui.fill(
    x,
    y,
    CARD.w,
    CARD.h,
    active ? "rgba(79,224,255,0.18)" : hot ? "rgba(79,224,255,0.1)" : "rgba(79,224,255,0.04)",
  );
  if (active) ui.brackets(x, y, CARD.w, CARD.h, C.cyan, 12, 2);
  ui.itemIcon(r.output, x + 18, y + 18, 56);
  const tech = lockedBy(r, c);
  // Found by what its machine makes: say so on a third line ("Produce: Polímero industrial").
  const made = sel.search ? searchMatch(r, sel.search)?.product : undefined;
  const tag = badge(r.output);
  const [top, mid] = made || tag ? [y + 24, y + 50] : [y + 30, y + 60];
  const textW = right - x - 92;
  ui.text(def.name, x + 92, top, { size: 21, bold: true, color: tech ? C.dim : C.text, maxW: textW });
  if (made)
    ui.text(t("holoPages.makes", { name: made }), x + 92, y + 74, { size: 13, bold: true, color: C.cyan, maxW: textW });
  if (tag && !made) ui.text(tag.text, x + 92, y + 74, { size: 13, bold: true, color: C[tag.tone], maxW: textW });
  if (tech) {
    ui.text(t("holoPages.requires", { name: tech.name }), x + 92, mid, { size: 14, color: C.amber, maxW: textW });
    ui.text(t("holoPages.locked"), right, y + 12, { size: 11, bold: true, align: "right", color: C.amber });
    return;
  }
  ui.text(`×${r.count} · ${r.seconds} s`, x + 92, mid, { size: 15, color: C.dim });
  const ok = affordable(r.inputs, c.inventory, c.queue) > 0;
  ui.text(ok ? t("holoPages.ready") : t("holoPages.missing"), right, mid, {
    size: 14,
    bold: true,
    align: "right",
    color: ok ? C.ok : C.bad,
  });
}
