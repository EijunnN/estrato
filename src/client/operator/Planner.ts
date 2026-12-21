import type { ItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { RECIPES } from "../../shared/data/recipes";
import { FLUIDS, isFluid } from "../../shared/fluids/kinds";
import { t as op } from "../../shared/i18n/t";
import { type Product, plan, type Step } from "../../shared/operator/chain";
import { modules } from "../../shared/orbit/catalog";
import { C } from "../holo/HoloUI";
import { drawPreviewFrame } from "../holo/pages/chrome";
import type { HoloContext } from "../holo/pages/context";
import { ScrollList } from "../holo/pages/scroll/scrollList";
import { placeMode } from "../ui/hotbar/hotbarSlots";
import { details } from "./details";

import { fmt, kit, nameOf, unit } from "./words";
export function shopping(steps: Step[], minutes = 1) {
  const kits = new Map<ItemId, number>();
  for (const s of steps) {
    const id = kit(s);
    if (id && !s.module && (s.units || s.manual))
      kits.set(id, (kits.get(id) ?? 0) + (s.units || Math.ceil(s.need * minutes)));
  }
  return kits;
}
export class Planner {
  list = new ScrollList("chain", { x: 36, y: 220, w: 568, h: 423 });
  index = 0;
  typing = false;
  digits = "";
  pinned = false;
  graph;
  constructor(
    readonly product: Product,
    public rate = product === "turbine"
      ? MACHINES.turbine.outputKW
      : RECIPES.some((r) => r.output === product)
        ? 1
        : 60,
    readonly batch = 0,
  ) {
    if (batch) this.rate = 10;
    this.graph = plan(product, batch ? batch / this.rate : rate);
  }
  get selected() {
    return this.graph.steps[this.index]!;
  }
  get preview() {
    return kit(this.selected) ?? null;
  }
  set(n: number) {
    this.rate = Math.min(99999, Math.max(1, Math.round(n)));
    this.graph = plan(this.product, this.batch ? this.batch / this.rate : this.rate);
    this.pinned = false;
  }
  key(e: KeyboardEvent) {
    if (!this.typing) return false;
    if (e.key === "Enter" || e.key === "Escape") {
      if (e.key === "Enter" && Number(this.digits)) this.set(Number(this.digits));
      this.typing = false;
    } else if (e.key === "Backspace") this.digits = this.digits.slice(0, -1);
    else if (/^\d$/.test(e.key) && this.digits.length < 5) this.digits += e.key;
    return true;
  }
  click(id: string, c: HoloContext) {
    const [action, value] = id.split(":");
    if (id === "goal") {
      this.typing = true;
      this.digits = "";
      return;
    }
    if (this.typing && Number(this.digits)) this.set(Number(this.digits));
    this.typing = false;
    if (action === "step") {
      this.index = Number(value);
      if (this.index < this.list.first || this.index >= this.list.first + 7)
        this.list.first = Math.min(this.list.max, Math.max(0, this.index - 3));
    }
    if (action === "adjust") this.set(this.rate + Number(value));
    if (id === "pin-chain" && !this.pinned) {
      for (const [item, count] of shopping(this.graph.steps, this.batch ? this.rate : 1)) {
        const recipe = RECIPES.find((r) => r.output === item);
        if (!recipe) continue;
        const need = Math.ceil((count - (c.inventory[item] ?? 0)) / recipe.count);
        const key = `r:${recipe.id}`;
        if (need > 0) c.map.tasks.change(key, Math.max(0, need - (c.map.tasks.counts.get(key) ?? 0)));
      }
      this.pinned = true;
    }
    this.list.click(id);
  }
  draw(c: HoloContext) {
    const { ui } = c;
    const { steps, kw, loop } = this.graph;
    ui.region("step:0", 210, 108, 410, 48);
    ui.text((this.batch ? `${this.batch} × ` : "") + nameOf(this.product), 212, 131, {
      size: 23,
      bold: true,
      maxW: 410,
    });
    ui.button("adjust:-10", "−", 36, 173, 46, 36, this.rate > 1);
    ui.button(
      "goal",
      `${this.typing ? `${this.digits}▏` : this.rate} ${this.batch ? "min" : unit(this.product)}`,
      90,
      173,
      164,
      36,
      true,
      C.cyan,
      18,
    );
    ui.button("adjust:10", "+", 262, 173, 46, 36);
    ui.text(`Σ ${fmt(kw)} kW · ${steps.length} ${op("operator.stages")}`, 606, 191, {
      size: 17,
      color: C.amber,
      align: "right",
      maxW: 280,
    });
    const first = this.list.fit(this.product, steps.length, 7);
    steps.slice(first, first + 7).forEach((s, i) => {
      const y = 220 + 61 * i,
        x = 44 + Math.min(s.depth, 5) * 11;
      const hot = ui.region(`step:${i + first}`, 36, y, 568, 56);
      const color = s === this.selected ? C.cyan : hot ? C.text : C.dim;
      ui.fill(36, y, 568, 56, s === this.selected ? "#113948" : "#061e2b");
      ui.fill(36, y, 3, 56, color);
      const p = s.product;
      if (!isFluid(p)) ui.itemIcon(p, x, y + 7, 42);
      else ui.text("◈", x + 12, y + 28, { color: FLUIDS[p].color, size: 21 });
      ui.text(nameOf(p), x + 51, y + 17, { color, size: 17, bold: true, maxW: 285 });
      const into = s.parents.map(nameOf).join(" + ");
      ui.text(into ? `↳ ${into}` : op("operator.target"), x + 51, y + 39, { size: 13, color: C.dim, maxW: 295 });
      ui.text(`${fmt(s.need)} ${unit(p)}`, 592, y + 17, { align: "right", size: 16, color: C.text });
      ui.text(
        s.module
          ? `×${s.units} ${modules[s.module]}`
          : s.machine
            ? `×${s.units} ${MACHINES[s.machine].name}`
            : s.manual
              ? op("operator.byHand")
              : op("operator.external"),
        592,
        y + 39,
        { align: "right", size: 13, color: C.amber, maxW: 150 },
      );
    });
    this.list.draw(ui);
    const s = this.selected;
    drawPreviewFrame(ui, op("operator.model"));
    details(c, s, loop, steps);
    const item = this.preview;
    if (item && RECIPES.some((r) => r.output === item)) {
      const build = placeMode(item) && !!c.inventory[item];
      ui.button(
        build ? "build-kit" : `kit:${item}`,
        build ? op("operator.build") : op("operator.craft"),
        652,
        602,
        178,
        48,
        true,
        C.ok,
        16,
      );
    }
    ui.button(
      (isFluid(s.product) ? "fluid:" : "codex:") + s.product,
      op("operator.codex"),
      840,
      602,
      116,
      48,
      true,
      C.cyan,
      16,
    );
    ui.button(
      "pin-chain",
      this.pinned ? op("operator.listUpdated") : op("operator.kitsToTasks"),
      966,
      602,
      278,
      48,
      !this.pinned,
      C.cyan,
      16,
    );
  }
}
