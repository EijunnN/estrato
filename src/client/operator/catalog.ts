import { CATEGORIES, RECIPES, type Recipe } from "../../shared/data/recipes";
import {
  recipeUnlocked,
  TECH_BY_ID,
  type TechId,
  type TechState,
  techAvailable,
  techDone,
} from "../../shared/data/tech";
import type { Selection } from "../holo/pages/context";
import { visibleRecipes } from "../holo/pages/context";
export const frontier = (s: TechState, id: TechId) =>
  techDone(s, id) ||
  techAvailable(s, id) ||
  (TECH_BY_ID[id].requires.length > 0 && TECH_BY_ID[id].requires.every((r) => techDone(s, r) || techAvailable(s, r)));
export function catalog(sel: Selection, tech: TechState) {
  if (sel.search.trim() || sel.allPlans || tech.sandbox) return visibleRecipes(sel);
  const near = (r: Recipe) => recipeUnlocked(r, tech) || (!!r.tech && techAvailable(tech, r.tech));
  const list = visibleRecipes(sel).filter(near);
  return list.sort((a, b) => Number(recipeUnlocked(b, tech)) - Number(recipeUnlocked(a, tech)));
}
export function sections(sel: Selection, s: TechState) {
  return CATEGORIES.map((cat) => ({ cat, rows: catalog({ ...sel, search: "", category: cat.id }, s) })).filter(
    (c) => c.rows.length,
  );
}
export function focus(sel: Selection, s: TechState) {
  if (sel.search || sel.allPlans || s.sandbox) return;
  const list = catalog(sel, s);
  if (list.some((r) => r.id === sel.recipe)) return;
  const first = list[0] ?? RECIPES.find((r) => recipeUnlocked(r, s));
  if (first) {
    sel.category = first.category;
    sel.recipe = first.id;
  }
}
