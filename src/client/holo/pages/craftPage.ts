import { ASSEMBLING } from "../../../shared/data/assembling";
import { ITEMS, type ItemId } from "../../../shared/data/items";
import { MACHINE_FOR_ITEM, MACHINES } from "../../../shared/data/machines";
import { portSummary } from "../../../shared/data/ports";
import { CATEGORIES, QUEUE_MAX, RECIPE_BY_ID, type RecipeCategory } from "../../../shared/data/recipes";
import { SMELTING } from "../../../shared/data/smelting";
import { C } from "../HoloUI";
import { drawPreviewFrame, glyph, label } from "./chrome";
import { affordable, craftAction, type HoloContext, type Page, recipeById, visibleRecipes } from "./context";

const catName = (id: RecipeCategory) => (CATEGORIES.find((k) => k.id === id)?.name ?? "").toUpperCase();

/** Fabricar: categories → blueprints → detail with costs, buttons and the fabrication queue. */
export const craftPage: Page = {
  draw(c) {
    categories(c);
    blueprints(c);
    detail(c);
    queue(c);
  },
  click(id, c) {
    const { sel } = c;
    const [kind, arg = ""] = id.split(":");
    if (kind === "cat") {
      sel.category = arg as RecipeCategory;
      sel.search = "";
      sel.recipe = visibleRecipes(sel)[0]?.id ?? sel.recipe;
    } else if (kind === "recipe") sel.recipe = arg;
    else if (kind === "search") sel.searching = !sel.searching;
    else if (kind === "q") return { t: "cancel", slot: Number(arg) };
    else if (kind === "make") {
      const r = recipeById(sel.recipe);
      if (r) return craftAction(r, arg === "max" ? QUEUE_MAX : Number(arg), c);
    }
    return null;
  },
};

function categories({ ui, sel, time }: HoloContext) {
  label(ui, "CATEGORÍAS", 36, 110);
  CATEGORIES.forEach((cat, i) => {
    const y = 136 + i * 66;
    const active = !sel.search && sel.category === cat.id;
    const hot = ui.region(`cat:${cat.id}`, 32, y, 220, 56);
    ui.fill(32, y, 220, 56, active ? "rgba(79,224,255,0.2)" : hot ? "rgba(79,224,255,0.1)" : "rgba(79,224,255,0.03)");
    if (active) ui.fill(32, y, 4, 56, C.cyan);
    glyph(ui, cat.id, 62, y + 28, cat.locked ? C.dim : C.cyan);
    ui.text(catName(cat.id), 92, y + 22, { size: 18, bold: true, color: cat.locked ? C.dim : C.text });
    const n = visibleRecipes({ ...sel, category: cat.id, search: "" }).length;
    ui.text(cat.locked ? "BLOQUEADO" : `${n} plano${n === 1 ? "" : "s"}`, 92, y + 41, {
      size: 13,
      color: cat.locked ? C.amber : C.dim,
    });
  });
  const y = 620;
  const hot = ui.region("search", 32, y, 220, 44);
  ui.stroke(32, y, 220, 44, sel.searching ? C.cyan : hot ? C.dim : C.faint, sel.searching ? 2 : 1.5);
  const caret = sel.searching && Math.sin(time * 8) > 0 ? "▌" : "";
  const text = sel.search || sel.searching ? `${sel.search}${caret}` : "/  BUSCAR PLANO";
  ui.text(text, 46, y + 23, { size: 17, color: sel.search || sel.searching ? C.text : C.dim });
}

function blueprints(c: HoloContext) {
  const { ui, sel } = c;
  const cat = CATEGORIES.find((k) => k.id === sel.category);
  label(ui, sel.search ? `RESULTADOS · "${sel.search.toUpperCase()}"` : `PLANOS · ${catName(sel.category)}`, 276, 110);
  const list = visibleRecipes(sel);
  if (!list.length) {
    ui.stroke(272, 136, 360, 120, C.faint);
    for (let k = 0; k < 14; k++) ui.fill(280 + k * 25, 140, 10, 112, "rgba(255,192,74,0.05)");
    ui.wrap(sel.search ? "Ningún plano coincide." : (cat?.locked ?? "Sin planos."), 292, 180, 320, 26, {
      size: 18,
      color: C.amber,
    });
    return;
  }
  list.forEach((r, i) => {
    const y = 136 + i * 102;
    const def = ITEMS[r.output];
    const active = r.id === sel.recipe;
    const hot = ui.region(`recipe:${r.id}`, 272, y, 360, 92);
    ui.fill(272, y, 360, 92, active ? "rgba(79,224,255,0.18)" : hot ? "rgba(79,224,255,0.1)" : "rgba(79,224,255,0.04)");
    if (active) ui.brackets(272, y, 360, 92, C.cyan, 12, 2);
    ui.itemIcon(r.output, 290, y + 18, 56);
    ui.text(def.name, 364, y + 30, { size: 21, bold: true });
    ui.text(`×${r.count} · ${r.seconds} s`, 364, y + 60, { size: 15, color: C.dim });
    const ok = affordable(r.inputs, c.inventory, c.queue) > 0;
    ui.text(ok ? "LISTO" : "FALTA", 616, y + 60, { size: 14, bold: true, align: "right", color: ok ? C.ok : C.bad });
  });
}

function detail(c: HoloContext) {
  const { ui, sel } = c;
  const r = recipeById(sel.recipe);
  drawPreviewFrame(ui, r ? `${r.seconds} s / unidad` : "");
  if (!r) return;
  const def = ITEMS[r.output];
  const x = 922;
  ui.text(def.name.toUpperCase(), x, 122, { size: 26, bold: true });
  const kind = def.kind === "machine" ? "MÁQUINA" : def.kind === "gear" ? "EQUIPO" : "RECURSO";
  ui.text(`${kind} · ${catName(r.category)}`, x, 150, { size: 13, bold: true, color: C.cyan });
  let y = ui.wrap(def.description, x, 182, 320, 23, { size: 16, color: C.text });
  for (const [k, v] of stats(r.output)) {
    ui.text(k, x, y + 6, { size: 14, color: C.dim });
    ui.text(v, 1244, y + 6, { size: 15, bold: true, align: "right" });
    ui.fill(x, y + 20, 322, 1, C.faint);
    y += 28;
  }
  label(ui, "REQUISITOS", 656, 404);
  const inputs = Object.entries(r.inputs) as [ItemId, number][];
  inputs.forEach(([id, need], i) => {
    const ry = 432 + i * (inputs.length > 2 ? 32 : 40);
    const have = c.inventory[id] ?? 0;
    ui.itemIcon(id, 656, ry - 2, 28);
    ui.text(ITEMS[id].name, 696, ry + 12, { size: 17 });
    ui.bar(900, ry + 6, 220, 12, have / need, have >= need ? C.ok : C.bad);
    ui.text(`${have} / ${need}`, 1244, ry + 12, {
      size: 17,
      bold: true,
      align: "right",
      color: have >= need ? C.ok : C.bad,
    });
  });
  const n = affordable(r.inputs, c.inventory, c.queue);
  ui.button("make:1", "FABRICAR ×1", 656, 530, 250, 52, n >= 1);
  ui.button("make:5", "×5", 918, 530, 100, 52, n >= 5);
  ui.button("make:max", n > 1 ? `MÁX ×${n}` : "MÁX", 1030, 530, 214, 52, n >= 1);
}

function stats(id: ItemId): Array<[string, string]> {
  const type = MACHINE_FOR_ITEM[id];
  const fuel = ITEMS[id].fuelMJ;
  if (fuel) return [["Energía al quemar", `${fuel} MJ`]];
  if (!type) return [];
  const m = MACHINES[type];
  if (m.outputKW > 0)
    return [
      ["Potencia", `${m.outputKW} kW`],
      ["Combustible", "Ramas, troncos, carbón"],
      m.tank > 0 ? ["Agua", `${m.rate * 60} L/min a plena carga`] : ["Depósito", `${m.capacity} u.`],
    ];
  if (type === "extractor" || type === "pump") {
    const pump = type === "pump";
    return [
      ["Consumo", `${m.drawKW} kW`],
      pump ? ["Bombeo (sobre agua)", `${m.rate * 60} L/min`] : ["Extracción", `${m.rate * 60} u/min`],
      pump ? ["Depósito", `${m.capacity} L`] : ["Almacén interno", `${m.capacity} u.`],
    ];
  }
  if (type === "smelter" || type === "assembler") {
    const r = SMELTING[0];
    const smelts = r ? `${Math.round((60 / r.seconds) * r.outCount)} lingotes/min` : "—";
    return [
      ["Consumo", `${m.drawKW} kW`],
      type === "smelter" ? ["Fundición", smelts] : ["Recetas", ASSEMBLING.map((a) => ITEMS[a.output].short).join(", ")],
      type === "smelter"
        ? ["Entrada / salida", `${m.capacity} + ${m.capacity} u.`]
        : ["Por ingrediente", `${m.capacity} u.`],
    ];
  }
  if (m.maxLinks === 0)
    return [
      type === "storage" ? ["Capacidad", `${m.capacity} u. en total`] : ["Bocas", portSummary(type)],
      ["Energía", "No necesita"],
    ];
  return [
    ["Cables", `hasta ${m.maxLinks}`],
    ["Altura", `${m.height} m`],
  ];
}

function queue(c: HoloContext) {
  const { ui } = c;
  const jobs = c.queue.jobs;
  label(ui, `COLA DE FABRICACIÓN  ${jobs.length}/${QUEUE_MAX}`, 656, 604);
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
