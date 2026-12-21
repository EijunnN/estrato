import { ITEMS } from "../../../shared/data/items";
import { QUEUE_MAX, RECIPE_BY_ID, type RecipeCategory } from "../../../shared/data/recipes";
import { isTechId } from "../../../shared/data/tech";
import { t as op, t } from "../../../shared/i18n/t";
import { catalog, focus, sections } from "../../operator/catalog";
import { suggest } from "../../operator/suggest";
import { engineeringLink } from "../engineering/pump";
import { C } from "../HoloUI";
import { drawPreviewFrame, glyph, label } from "./chrome";
import { affordable, craftAction, type HoloContext, type Page, recipeById } from "./context";
import { BLUEPRINTS, blueprints, catName, lockedBy } from "./craft/blueprints";
import { requirements } from "./craft/requirements";
import { stats } from "./recipeStats";

/**
 * Fabricar: categories → blueprints → detail with costs, buttons and the
 * fabrication queue. Search and the full view also include later technologies.
 */
export const craftPage: Page = {
  draw(c) {
    focus(c.sel, c.tech);
    categories(c);
    blueprints(c);
    detail(c);
    queue(c);
  },
  click(id, c) {
    const { sel } = c;
    if (c.map?.tasks?.click(id, `r:${sel.recipe}`)) return null;
    if (BLUEPRINTS.click(id)) return null;
    const [kind, arg = ""] = id.split(":");
    if (id === "catalog") {
      sel.allPlans = !sel.allPlans;
      sel.search = "";
      focus(sel, c.tech);
      return null;
    }
    if (kind === "suggest") {
      const r = recipeById(arg);
      if (r) Object.assign(sel, { category: r.category, recipe: r.id, search: "" });
      return null;
    }
    if (kind === "cat") {
      sel.category = arg as RecipeCategory;
      sel.search = "";
      sel.recipe = catalog(sel, c.tech)[0]?.id ?? sel.recipe;
    } else if (kind === "recipe") sel.recipe = arg;
    else if (kind === "search") sel.searching = !sel.searching;
    else if (kind === "q") return { t: "cancel", slot: Number(arg) };
    else if (kind === "tree" && isTechId(arg)) {
      sel.page = "tech";
      sel.tech = arg;
    } else if (kind === "make") {
      const r = recipeById(sel.recipe);
      if (r) return craftAction(r, arg === "max" ? QUEUE_MAX : Number(arg), c);
    }
    return null;
  },
  /** The wheel over PLANOS scrolls it. */
  pointer(_c, p) {
    return { redraw: BLUEPRINTS.wheel(p) };
  },
};

function categories(c: HoloContext) {
  const { ui, sel, time } = c;
  const rec =
    c.campaign && c.machines
      ? suggest(c.campaign, c.tech, c.machines(), c.inventory, c.map?.feeds?.structures?.())
      : undefined;
  label(ui, t("holoPages.categories"), 36, 110);
  sections(sel, c.tech).forEach(({ cat, rows }, i) => {
    const y = 136 + i * 58;
    const active = !sel.search && sel.category === cat.id;
    const hot = ui.region(`cat:${cat.id}`, 32, y, 220, 56);
    ui.fill(32, y, 220, 56, active ? "rgba(79,224,255,0.2)" : hot ? "rgba(79,224,255,0.1)" : "rgba(79,224,255,0.03)");
    if (active) ui.fill(32, y, 4, 56, C.cyan);
    const n = rows.length;
    glyph(ui, cat.id, 62, y + 28, n ? C.cyan : C.dim);
    ui.text(catName(cat.id), 92, y + 22, { size: 18, bold: true, color: n ? C.text : C.dim });
    ui.text(n ? t("holoPages.plansCount", { n }) : t("holoPages.soon"), 92, y + 41, {
      size: 13,
      color: n ? C.dim : C.amber,
    });
  });
  if (rec) ui.button(`suggest:${rec.id}`, `★ ${ITEMS[rec.output].short}`, 32, 545, 220, 32, true, C.amber, 14);
  if (!c.tech.sandbox)
    ui.button(
      "catalog",
      sel.allPlans ? op("operator.myStage") : op("operator.showAll"),
      32,
      582,
      220,
      30,
      true,
      C.cyan,
      14,
    );
  const y = 620;
  const hot = ui.region("search", 32, y, 220, 44);
  ui.stroke(32, y, 220, 44, sel.searching ? C.cyan : hot ? C.dim : C.faint, sel.searching ? 2 : 1.5);
  const caret = sel.searching && Math.sin(time * 8) > 0 ? "▌" : "";
  const text = sel.search || sel.searching ? `${sel.search}${caret}` : t("holoPages.searchBlueprint");
  ui.text(text, 46, y + 23, { size: 17, color: sel.search || sel.searching ? C.text : C.dim });
}

function detail(c: HoloContext) {
  const { ui, sel } = c;
  const r = recipeById(sel.recipe);
  drawPreviewFrame(ui, r ? t("holoPages.perUnit", { s: r.seconds }) : "");
  if (!r) return;
  const def = ITEMS[r.output];
  ui.region(`codex:${r.output}`, 652, 104, 250, 280);
  ui.region(`codex:${r.output}`, 922, 104, 322, 42);
  const x = 922;
  ui.text(def.name.toUpperCase(), x, 122, { size: 26, bold: true, maxW: 322 });
  const kind = {
    machine: t("holoPages.typeMachine"),
    gear: t("holo.kindGear"),
    structure: t("holo.kindStructureLong"),
    part: t("holoPages.typeResource"),
    resource: t("holoPages.typeResource"),
  }[def.kind];
  ui.text(`${kind} · ${catName(r.category)}`, x, 150, { size: 13, bold: true, color: C.cyan });
  let y = ui.wrap(def.description, x, 182, 320, 23, { size: 16, color: C.text });
  for (const [k, v] of stats(r.output)) {
    ui.text(k, x, y + 6, { size: 14, color: C.dim });
    ui.text(v, 1244, y + 6, { size: 15, bold: true, align: "right" });
    ui.fill(x, y + 20, 322, 1, C.faint);
    y += 28;
  }
  requirements(c, r);
  ui.button(`plan:${r.output}`, op("operator.plan"), 798, 388, 125, 31, true, C.cyan, 14);
  engineeringLink(ui, r.output);
  c.map?.tasks?.buttons(ui, `r:${r.id}`, 1090, 388);
  const tech = lockedBy(r, c);
  if (tech) {
    lockedBox(c, tech.name);
    ui.button(`tree:${tech.id}`, t("holoPages.viewInTree"), 1030, 530, 214, 52, true, "#b48cff");
    return;
  }
  const n = affordable(r.inputs, c.inventory, c.queue);
  ui.button("make:1", t("holoPages.craftOne"), 656, 530, 250, 52, n >= 1);
  ui.button("make:5", "×5", 918, 530, 100, 52, n >= 5);
  ui.button("make:max", n > 1 ? t("holoPages.maxN", { n }) : t("holoPages.max"), 1030, 530, 214, 52, n >= 1);
}

/** In place of FABRICAR, a blueprint not researched yet: what it waits for, on two lines inside the box. */
export const LOCKED_BOX = { x: 656, y: 530, w: 362, h: 52 };
function lockedBox({ ui }: HoloContext, techName: string) {
  const { x, y, w, h } = LOCKED_BOX;
  ui.region("make:1", x, y, w, h); // a click says why it can't be made (craftRefusal)
  ui.fill(x, y, w, h, "rgba(120,140,150,0.08)");
  ui.stroke(x, y, w, h, "rgba(150,170,180,0.35)");
  const cx = x + w / 2;
  ui.text(t("holoPages.requiresResearch"), cx, y + 15, {
    size: 11,
    bold: true,
    color: C.amber,
    align: "center",
    maxW: w - 20,
  });
  ui.text(techName.toUpperCase(), cx, y + 35, { size: 18, bold: true, color: C.text, align: "center", maxW: w - 20 });
}

function queue(c: HoloContext) {
  const { ui } = c;
  const jobs = c.queue.jobs;
  label(ui, t("holoPages.queueLabel", { n: jobs.length, max: QUEUE_MAX }), 656, 604);
  for (let i = 0; i < QUEUE_MAX; i++) {
    const x = 656 + i * 74;
    const id = jobs[i];
    const r = id ? RECIPE_BY_ID.get(id) : undefined;
    if (!r) {
      ui.stroke(x, 626, 66, 40, C.faint, 1);
      continue;
    }
    const hot = ui.region(`q:${i}`, x, 626, 66, 40);
    ui.fill(x, 626, 66, 40, hot ? "rgba(255,106,80,0.35)" : "rgba(79,224,255,0.12)");
    ui.itemIcon(r.output, x + 6, 632, 24);
    ui.text(hot ? "✕" : i === 0 ? `${Math.ceil(r.seconds - c.queue.elapsed)}s` : `#${i + 1}`, x + 46, 645, {
      size: 14,
      bold: true,
      align: "center",
      color: hot ? C.bad : C.text,
    });
    if (i === 0) ui.bar(x, 662, 66, 4, c.queue.elapsed / r.seconds, C.ok);
  }
}
