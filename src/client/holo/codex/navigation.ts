import { type ItemId, isItemId } from "../../../shared/data/items";
import { RECIPES } from "../../../shared/data/recipes";
import { isTechId } from "../../../shared/data/tech";
import { sources } from "../../../shared/engineering/power";
import { type FluidKind, isFluid } from "../../../shared/fluids/kinds";
import { t } from "../../../shared/i18n/t";
import { catalog } from "../../operator/catalog";
import { Desk } from "../../operator/Desk";
import { Planner } from "../../operator/Planner";
import { placeMode } from "../../ui/hotbar/hotbarSlots";
import { C } from "../HoloUI";
import { tabClick } from "../pages/chrome";
import { type HoloContext, type Page, type Selection, typeSearch } from "../pages/context";
import { BLUEPRINTS } from "../pages/craft/blueprints";
import { PAGES } from "../pages/index";
import { ScrollList } from "../pages/scroll/scrollList";
import { codexView } from "./codexView";
import { fluidView } from "./fluidView";
import { cargoView, searchView } from "./search";

type View = { desk?: Desk; planner?: Planner; list: ScrollList; item?: ItemId; fluid?: FluidKind; phase?: number };
export class Codex implements Page {
  private stack: View[] = [];
  private query = "";
  private typing = false;
  get hint() {
    return t("holo.cxHint");
  }
  get current() {
    return this.stack.at(-1);
  }
  page(s: Selection): Page {
    return this.current ? this : PAGES[s.page];
  }
  reset() {
    this.stack = [];
    this.typing = false;
  }
  operations() {
    this.reset();
    const desk = new Desk();
    this.stack.push({ desk, list: desk.list });
  }
  openCodex(item: ItemId) {
    if (this.current?.item === item) return;
    if (this.stack.length >= 64) this.stack.shift();
    this.stack.push({ item, list: new ScrollList("uses", { x: 808, y: 252, w: 410, h: 402 }) });
    this.typing = false;
  }
  key(s: Selection, e: KeyboardEvent) {
    if (!this.current) return typeSearch(s, e);
    if (this.current.desk) return false;
    if (this.current.planner) return this.current.planner.key(e);
    if (!this.typing) {
      if (e.key !== "/" || this.current.fluid || this.current.item || this.current.phase) return false;
      this.typing = true;
    } else if (e.key === "Enter" || e.key === "Escape") this.typing = false;
    else if (e.key === "Backspace") this.query = this.query.slice(0, -1);
    else if (e.key.length === 1 && this.query.length < 38) this.query += e.key;
    return true;
  }
  pointer(_: HoloContext, p: Parameters<NonNullable<Page["pointer"]>>[1]) {
    return { redraw: this.current?.list.wheel(p) };
  }
  draw(c: HoloContext) {
    const { list, item, phase, fluid } = this.current!;
    c.ui.button("back", t("holo.cxBack"), 36, 108, 154, 50, true, C.cyan, 17);
    if (this.current?.desk) this.current.desk.draw(c);
    else if (this.current?.planner) this.current.planner.draw(c);
    else if (fluid) fluidView(c, list, fluid);
    else if (item) codexView(c, item, list);
    else if (phase) cargoView(c, phase);
    else searchView(c, list, this.query, this.typing);
  }
  click(id: string, c: HoloContext) {
    const { sel } = c;
    const tab = tabClick(id);
    const [action, value] = id.split(":");
    const p = this.current?.planner;
    if (id === "switch-rates" && this.current?.desk) {
      this.current.desk.rates = !this.current.desk.rates;
      return null;
    }
    if ((action === "batch" || action === "plan") && (isItemId(value) || isFluid(value))) {
      const initial = Number(id.split(":")[2]);
      const planner = new Planner(value, initial > 0 ? initial : undefined, action === "batch" ? initial : 0);
      if (this.stack.length >= 64) this.stack.shift();
      this.stack.push({ planner, list: planner.list });
      this.typing = false;
      return null;
    }
    if (p && !tab && id !== "back" && !["codex", "fluid", "kit", "research-go"].includes(action)) {
      if (id === "build-kit" && p.preview && c.inventory[p.preview]) {
        const mode = placeMode(p.preview);
        if (!mode) return null;
        c.sel.item = p.preview;
        return PAGES.inventory.click(
          mode === "belt" ? "lay" : mode === "wire" || mode === "pipe" || mode === "rail" ? mode : "place",
          c,
        );
      }
      p.click(id, c);
      return null;
    }
    if (action === "locate") {
      const m = c.machineById(Number(value));
      if (m) {
        c.map.follow = false;
        c.map.layers.machines = true;
        c.map.panel = "layers";
        c.map.view.frame(m.x, m.z, m.x, m.z);
        c.map.targetId = m.id;
        sel.page = "map";
        this.reset();
      }
      return null;
    }
    if (tab) {
      sel.page = tab;
      this.reset();
    } else if (action === "codex" && isItemId(value)) this.openCodex(value);
    else if (action === "fluid" && isFluid(value)) {
      this.typing = false;
      if (this.current?.fluid) this.current.fluid = value;
      else this.stack.push({ fluid: value, list: new ScrollList("fluids", { x: 330, y: 310, w: 885, h: 336 }) });
    } else if (id === "lookup") {
      if (!this.current || this.current.desk) {
        this.stack.push({ list: new ScrollList("matches", { x: 36, y: 183, w: 1180, h: 468 }) });
        this.query = "";
      }
      this.typing = true;
    } else if (id === "installation" || action === "electricity") {
      this.reset();
      sel.page = "guide";
      sel.need = id === "installation" ? 1 : 0;
      if (isItemId(value)) sel.source = sources.findIndex((m) => m.item === value);
    } else if (!this.current && action !== "kit" && action !== "research-go") return PAGES[sel.page].click(id, c);
    else if (id === "back") {
      this.stack.pop();
      this.typing = false;
    } else if (action === "cargo-go" && this.current)
      this.stack.push({ phase: Number(value), list: this.current.list });
    else if (action === "research-go" && isTechId(value)) {
      sel.page = "tech";
      sel.tech = value;
      this.reset();
    } else if (action === "recipe-go" || action === "kit") {
      const r = RECIPES.find((r) => (action === "kit" ? r.output === value : r.id === value));
      if (r) {
        Object.assign(sel, { page: "craft", category: r.category, recipe: r.id, search: "" });
        if (r.tech && !c.tech.sandbox && !c.tech.unlocked.includes(r.tech)) sel.allPlans = true;
        const rows = catalog(sel, c.tech);
        BLUEPRINTS.fit(r.category, rows.length, 5);
        BLUEPRINTS.first = Math.min(rows.indexOf(r), BLUEPRINTS.max);
        this.reset();
      }
    } else if (id === "wear-go") {
      sel.page = "gear";
      this.reset();
    } else this.current?.list.click(id);
    sel.searching = false;
    return null;
  }
}
