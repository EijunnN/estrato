import { ITEMS, type ItemId } from "../../shared/data/items";
import { RECIPES } from "../../shared/data/recipes";
import { t } from "../../shared/i18n/t";
import type { Input } from "../core/Input";
import { craftAction, inventoryItem } from "../holo/pages/context";
import { BLUEPRINTS } from "../holo/pages/craft/blueprints";
import { IndustryPanel } from "../industry/IndustryPanel";
import { catalog } from "../operator/catalog";
import type { Session, Welcome } from "../session/Session";
import { stopModes } from "../session/tools";
import { placeMode } from "../ui/hotbar/hotbarSlots";
import { calculate, type Result, search } from "./search";

export function controls(s: Session, input: Input, w: Welcome) {
  const { map, net, menu, hotbar } = s,
    sel = menu.sel;
  map.pins.list = w.pins ?? [];
  net.on("pins", ({ list }) => {
    map.pins.list = list;
  });
  const panel = document.createElement("section");
  panel.id = "finder";
  panel.hidden = true;
  document.querySelector("#hud")?.append(panel);
  let query = "",
    index = 0,
    results: Result[] = [];
  const row = (value: string, tag: string, active = false) => {
    const el = document.createElement("div"),
      hint = document.createElement("small");
    el.textContent = value;
    hint.textContent = tag;
    el.append(hint);
    if (active) el.className = "chosen";
    panel.append(el);
  };
  function draw() {
    panel.replaceChildren();
    row(t("hudMore.finderHead"), t("hudMore.finderClose"));
    row(`${query}▏`, "↑ ↓");
    const value = calculate(query);
    results = value === null ? search(query) : [];
    if (value !== null) row(`= ${value}`, "/ MIN", true);
    else if (!results.length) row(t("hudMore.finderNone"), t("hudMore.finderScope"));
    const start = Math.max(0, index - 4);
    results.slice(start, start + 5).forEach((r, i) => {
      row(
        r.name,
        "tech" in r ? "TECH" : t("hudMore.finderUnits", { n: s.inventory[r.item] ?? 0 }),
        start + i === index,
      );
    });
    const r = results[index];
    if (!r) return;
    const item = "item" in r ? r.item : null;
    row(
      item ? t("hudMore.finderCard") : t("hudMore.finderTech"),
      [
        item && RECIPES.some((a) => a.output === item) ? t("hudMore.finderRecipe") : "",
        item && placeMode(item) && s.inventory[item] && !s.rovers.driving ? t("hudMore.finderBuild") : "",
      ]
        .filter(Boolean)
        .join("   ·   "),
    );
  }
  function open(r: Result, e: KeyboardEvent) {
    panel.hidden = true;
    if ("item" in r && e.altKey) {
      const recipe = RECIPES.find((a) => a.output === r.item);
      const action = recipe && craftAction(recipe, 1, s);
      if (action) {
        menu.onAction(action);
        return;
      }
    }
    if ("item" in r && e.ctrlKey && placeMode(r.item) && s.inventory[r.item] && !s.rovers.driving) {
      menu.close();
      stopModes(s);
      hotbar.place(r.item);
      return;
    }
    stopModes(s);
    if (!menu.isOpen) menu.toggle();
    menu.book.reset();
    sel.searching = false;
    if ("tech" in r) {
      sel.page = "tech";
      sel.tech = r.tech;
      return;
    }
    const recipe = (e.shiftKey || e.altKey) && RECIPES.find((a) => a.output === r.item);
    if (!recipe) return menu.book.openCodex(r.item);
    Object.assign(sel, { page: "craft", category: recipe.category, recipe: recipe.id, search: "" });
    if (recipe.tech && !s.tech.unlocked.includes(recipe.tech)) sel.allPlans = true;
    const rows = catalog(sel, s.tech);
    BLUEPRINTS.fit(recipe.category, rows.length, 5);
    BLUEPRINTS.first = Math.min(rows.indexOf(recipe), BLUEPRINTS.max);
  }
  function pin(i: number) {
    let item: ItemId | null = hotbar.active ?? hotbar.slots[i] ?? null;
    if (!panel.hidden) {
      const r = results[index];
      item = r && "item" in r ? r.item : null;
    } else if (menu.isOpen)
      item =
        menu.book.current?.item ??
        (sel.page === "inventory"
          ? inventoryItem(sel, s.inventory)
          : sel.page === "craft"
            ? (RECIPES.find((r) => r.id === sel.recipe)?.output ?? null)
            : null);
    if (!item) return;
    hotbar.favorites.toggle(i, item);
    hotbar.slots = hotbar.favorites.assign(hotbar.slots, s.inventory);
    const state = t(hotbar.favorites.pins[i] ? "hudMore.pinned" : "hudMore.unpinned");
    s.toast(t("hudMore.pinToast", { item: ITEMS[item].short, state, n: i + 1 }), "#59faff");
  }
  const industry = new IndustryPanel(s, input, w);
  const previous = input.textSink;
  input.textSink = (e) => {
    if (panel.hidden) {
      if (menu.isOpen && sel.page === "map" && !menu.book.current && map.pins.key(e, map, (m) => net.send(m)))
        return true;
      map.pins.draft = undefined;
      if (previous?.(e)) return true;
      if (e.code === "KeyI" && !menu.isOpen && !e.altKey && !e.ctrlKey) {
        if (!e.repeat) industry.open();
        return true;
      }
      if (e.code === "KeyP" && !menu.isOpen && !e.altKey && !e.ctrlKey && !industry.isOpen) {
        if (!e.repeat) {
          stopModes(s);
          menu.toggle();
          menu.book.operations();
        }
        return true;
      }
      if (e.code === "KeyN") {
        if (!e.repeat) {
          panel.hidden = false;
          index = 0;
          query = "";
          draw();
        }
        return true;
      }
      if (e.code === "KeyJ" && e.altKey) {
        map.tasks.counts.clear();
        return true;
      }
    }
    if (e.altKey && /^Digit[1-8]$/.test(e.code)) {
      if (!e.repeat) pin(Number(e.code.slice(-1)) - 1);
      return true;
    }
    if (panel.hidden) return false;
    if (e.key === "Tab" || e.key === "Escape") panel.hidden = true;
    else if (e.key === "Enter") {
      e.stopImmediatePropagation();
      const r = results[index];
      if (r) open(r, e);
      else panel.hidden = true;
    } else {
      if (e.key === "ArrowDown") index = Math.min(index + 1, Math.max(0, results.length - 1));
      else if (e.key === "ArrowUp") index = Math.max(index - 1, 0);
      else if (e.key === "Backspace") {
        query = query.slice(0, -1);
        index = 0;
      } else if (e.key.length === 1 && query.length < 80) {
        query += e.key;
        index = 0;
      }
      draw();
    }
    return true;
  };
  input.modal = () => industry.isOpen || !panel.hidden || !!map.pins.draft;
  input.barWheel = (dir) => {
    hotbar.favorites.cycle(dir);
    hotbar.slots = hotbar.favorites.assign([], s.inventory);
    s.toast(t("hudMore.barToast", { n: hotbar.favorites.page + 1 }), "#59faff");
  };
  document.addEventListener("pointerlockchange", () => {
    if (!input.locked) {
      panel.hidden = true;
      map.pins.draft = undefined;
    }
  });
}
