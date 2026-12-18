import { ITEMS, type ItemId, isItemId } from "../../shared/data/items";
import { MACHINES, STANDBY_TYPES } from "../../shared/data/machines";
import { smeltingFor } from "../../shared/data/production/smelting";
import { t } from "../../shared/i18n/t";
import type { Inventory, MachineState } from "../../shared/net/protocol";
import { fluidAround } from "../../shared/refining/fluidNet";
import { fuelsFor } from "../../shared/refining/machines";
import { isGenerator } from "../../shared/rules/network";
import { MAKERS } from "../../shared/rules/production";
import { isStore } from "../../shared/storage/types";
import type { BeltSystem } from "../belts/BeltSystem";
import { setSmelt } from "../build/setSmelt";
import { bulk } from "../control/bulk";
import { manufacturerRecipe } from "../manufacturing/manufacturerOps";
import type { PipeRemoval, PipeSystem } from "../pipes/PipeSystem";
import { assemblerRecipe, drainTank, type RecipeCtx, recipeInputs, refineryRecipe } from "../refining/recipeOps";
import type { ServerPlayer } from "../state/players";
import type { BuildDeps } from "./BuildSystem";
import { contents, total } from "./consumers";
import type { MachineSim } from "./MachineSim";
import { routerOp, toggleStandby } from "./routerOps";
import type { WireSystem } from "./WireSystem";

/** Players use machines from this far beyond the footprint. */
const USE_REACH = 4.5;
/** `count` from the network: a positive whole number, else "all of it"; never more than `max`. */
const amount = (count: unknown, max: number) =>
  typeof count === "number" && Number.isInteger(count) && count > 0 ? Math.min(count, max) : max;
/** What a "machine" message may carry besides the op (all of it unchecked, from the network). */
interface UseArgs {
  item?: unknown;
  count?: unknown;
  recipe?: unknown;
  port?: unknown;
  rule?: unknown;
}
export class MachineUse {
  constructor(
    private readonly machines: MachineSim,
    private readonly wires: WireSystem,
    private readonly belts: BeltSystem,
    private readonly pipes: PipeSystem,
    private readonly d: BuildDeps,
    /** Why a machine cannot be dismantled right now (a drone port whose drone flies), if so. */
    private readonly busy: (id: number) => string | null = () => null,
    /** Taking up the rails of a station or pillar being dismantled (railway: trains/Railway.ts). */
    private readonly detach: (id: number) => PipeRemoval = () => ({ back: [], apply: () => {} }),
  ) {}

  use(p: ServerPlayer, id: number, op: string, { item, count, recipe, port, rule }: UseArgs) {
    const m = this.machines.all.get(id);
    if (!m || Math.hypot(p.state.x - m.x, p.state.z - m.z) > MACHINES[m.type].radius + USE_REACH) return;
    if (op === "dismantle") return this.dismantle(p, m);
    const it = isItemId(item) ? item : null;
    let changed = false;
    if ((op === "same" || op === "collect") && isStore(m.type)) {
      changed = bulk(p.inventory, m.items, MACHINES[m.type].capacity, op);
      if (changed) this.d.syncInventory(p);
      else this.fail(p, t("works.transferFailed"));
    } else if (op === "take") changed = this.take(p, m, count);
    else if (op === "fuel" && it) changed = this.fuel(p, m, it, count);
    else if (op === "load" && it)
      changed = m.type === "smelter" ? this.load(p, m, it, count) : this.ingredient(p, m, it, count);
    else if (op === "recipe") changed = this.recipe(p, m, recipe);
    else if (op === "drain") changed = drainTank(m);
    else if (op === "store" && it) changed = this.store(p, m, it, count);
    else if (op === "withdraw" && it) changed = this.withdraw(p, m, it, count);
    else if (op === "toggle_standby" && STANDBY_TYPES.has(m.type)) changed = toggleStandby(m);
    else if (op === "contribute" && m.type === "nexus") changed = (this.d.research?.contribute(p, it) ?? 0) > 0;
    else if (op === "filter" || op === "outlet" || op === "priority" || op === "reverse") {
      const r = routerOp(m, op, port, rule, this.belts.sim.of(m.id).length);
      changed = typeof r === "string" ? this.fail(p, r) : r;
    }
    if (changed) this.machines.touch(m.id);
  }

  /** Extractor ore, smelter ingots or assembled parts into the player's inventory (up to `count`, as much as fits). */
  private take(p: ServerPlayer, m: MachineState, count: unknown): boolean {
    if (m.type === "extractor") {
      if (!m.ore) return false;
      const n = this.d.give(p, m.ore, amount(count, Math.floor(m.stored)));
      m.stored -= n;
      return n > 0;
    }
    if (m.type === "grav_coupler") return this.drain(p, m.items, count); // what a terminal holds, by hand
    return (MAKERS.has(m.type) || m.type === "reactor") && this.drain(p, m.output, count);
  }

  private fuel(p: ServerPlayer, m: MachineState, item: ItemId, count: unknown): boolean {
    if (!isGenerator(m) || !fuelsFor(m.type).includes(item)) return false;
    return this.move(p, m.fuel, item, amount(count, MACHINES[m.type].capacity - this.machines.fuelCount(m))) > 0;
  }

  /** Ore into a smelter; what is loaded picks the recipe (one ore at a time). */
  private load(p: ServerPlayer, m: MachineState, item: ItemId, count: unknown): boolean {
    const r = smeltingFor(item);
    if (m.type !== "smelter" || !r) return false;
    if (m.recipe !== r.id && total(m.input) > 0) return this.fail(p, t("works.furnaceHasOre"));
    const n = this.move(p, m.input, item, amount(count, MACHINES.smelter.capacity - total(m.input)));
    if (n > 0) m.recipe = r.id;
    return n > 0;
  }

  /** An ingredient of its recipe into an assembler or a refinery, up to its capacity of that ingredient. */
  private ingredient(p: ServerPlayer, m: MachineState, item: ItemId, count: unknown): boolean {
    const uses = recipeInputs(m);
    if (!uses) return this.fail(p, t("works.pickRecipe"));
    if (!uses.includes(item)) return this.fail(p, t("works.notInRecipe", { name: ITEMS[item].name }));
    return this.move(p, m.input, item, amount(count, MACHINES[m.type].capacity - (m.input[item] ?? 0))) > 0;
  }

  /** A smelter's, assembler's, manufacturer's or refinery's recipe (refining/recipeOps.ts): the old ingredients go back to the
   * player, what it made stays; a refinery's must be allowed by the research and match the fluid its pipes carry. */
  private recipe(p: ServerPlayer, m: MachineState, id: unknown): boolean {
    const ctx: RecipeCtx = {
      ...{ tech: this.d.research?.state, alts: this.d.alts },
      around: () => fluidAround(m.id, this.machines.all.values(), this.pipes.sim.all.values()),
      giveBack: (items) => {
        if (!this.d.fits(p, items)) return false;
        for (const [item, n] of items) this.d.give(p, item, n);
        return true;
      },
      fail: (reason) => this.fail(p, reason),
    };
    if (m.type === "smelter") return setSmelt(m, id, ctx);
    if (m.type === "manufacturer") return manufacturerRecipe(m, id, ctx);
    return m.type === "refinery" ? refineryRecipe(m, id, ctx) : assemblerRecipe(m, id, ctx);
  }

  private store(p: ServerPlayer, m: MachineState, item: ItemId, count: unknown): boolean {
    if (!isStore(m.type)) return false;
    const free = MACHINES[m.type].capacity - total(m.items);
    if (free <= 0) return this.fail(p, t("works.storeFull", { n: MACHINES[m.type].capacity }));
    return this.move(p, m.items, item, amount(count, free)) > 0;
  }

  private withdraw(p: ServerPlayer, m: MachineState, item: ItemId, count: unknown): boolean {
    if (!isStore(m.type)) return false;
    const n = this.d.give(p, item, amount(count, m.items[item] ?? 0));
    if (n <= 0) return (m.items[item] ?? 0) > 0 && this.fail(p, t("works.inventoryFull"));
    m.items[item] = (m.items[item] ?? 0) - n;
    if (!m.items[item]) delete m.items[item];
    return true;
  }

  /** Up to `max` of `item` from the player into `into`; returns how many moved. */
  private move(p: ServerPlayer, into: Inventory, item: ItemId, max: number): number {
    const n = Math.min(p.inventory[item] ?? 0, max);
    if (n <= 0) return 0;
    p.inventory[item] = (p.inventory[item] ?? 0) - n;
    into[item] = (into[item] ?? 0) + n;
    this.d.syncInventory(p);
    return n;
  }

  /** Up to `count` items of `from` (all of them without it) into the player's inventory, as far as they fit. */
  private drain(p: ServerPlayer, from: Inventory, count: unknown): boolean {
    let left = amount(count, total(from));
    let moved = false;
    for (const [item, n] of Object.entries(from) as [ItemId, number][]) {
      const got = this.d.give(p, item, Math.min(n, left));
      left -= got;
      from[item] = n - got;
      if (!from[item]) delete from[item];
      moved ||= got > 0;
    }
    return moved;
  }

  /**
   * Back into the kit: the machine, whatever it held (a port's drone too), its cables, its belts with
   * what rides them and its pipes (and supports they leave bare) go to the player (all of it, or nothing).
   */
  private dismantle(p: ServerPlayer, m: MachineState) {
    const busy = this.busy(m.id);
    if (busy) return this.fail(p, busy);
    const belts = this.belts.removal(this.belts.sim.of(m.id), m.id);
    const pipes = this.pipes.removal(this.pipes.sim.of(m.id), m.id);
    const rails = this.detach(m.id);
    const back: Array<[ItemId, number]> = [[MACHINES[m.type].item, 1], ...contents(m), ...belts.back, ...pipes.back];
    back.push(...rails.back);
    const cable = this.machines.cablesOf(m.id).reduce((n, c) => n + c.cost, 0);
    if (cable > 0) back.push(["cable", cable]);
    if (!this.d.fits(p, back)) return this.fail(p, t("works.fullGiveBack"));
    this.wires.cutAll(m.id);
    belts.apply();
    pipes.apply();
    rails.apply();
    this.machines.remove(m.id);
    this.d.broadcast({ t: "unmachine", id: m.id });
    for (const [item, n] of back) this.d.give(p, item, n);
  }

  private fail(p: ServerPlayer, reason: string): false {
    this.d.send(p, { t: "built", ok: false, reason });
    return false;
  }
}
