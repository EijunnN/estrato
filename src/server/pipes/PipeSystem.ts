import type { ItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { GRADES, type Grade, pipeItem, type Slots } from "../../shared/hydraulics/lines";
import { t } from "../../shared/i18n/t";
import type { MachineState, PipeState } from "../../shared/net/protocol";
import { fluidLookup } from "../../shared/refining/fluidNet";
import type { RouteStyle } from "../../shared/routing/route";
import { checkPipe, PIPE, pipeSupportSpot } from "../../shared/rules/pipes";
import { carriesAnother, pickSupportSpot, type SupportAt, supportY } from "../../shared/stacking/stacks";
import type { SupportPlacer } from "../belts/BeltSystem";
import type { BuildDeps } from "../machines/BuildSystem";
import type { MachineSim } from "../machines/MachineSim";
import type { ServerPlayer } from "../state/players";
import type { PipeSim } from "./PipeSim";

/** Players reach the machines they pipe between from this far beyond a full span. */
const PIPE_REACH = PIPE.MAX_SPAN + 9;

/** Removing some pipes: what goes back to the player, and doing it. */
export interface PipeRemoval {
  back: Array<[ItemId, number]>;
  apply(): void;
}

/**
 * Laying pipes by hand (water or gas: never both in one network) (one pipe item per started 2 m), placing a pipe
 * support at the end of a new span to carry on or branch, and taking pipes up:
 * their pipe items go back to the player, and so does a support left with no pipe.
 */
export class PipeSystem {
  constructor(
    readonly sim: PipeSim,
    private readonly machines: MachineSim,
    private readonly d: BuildDeps,
    private readonly place: SupportPlacer,
  ) {}

  pipe(p: ServerPlayer, a: number, b: number, style?: RouteStyle, grade: Grade = 1, slots: Slots = {}) {
    const ma = this.machines.all.get(a);
    const mb = this.machines.all.get(b);
    if (!ma || !mb) return this.fail(p, t("works.machineGone"));
    if (!this.near(p, ma) || !this.near(p, mb)) return this.fail(p, t("works.nearMachines"));
    const c = checkPipe(
      this.d.world,
      ma,
      mb,
      this.sim.all.values(),
      p.inventory,
      0,
      this.fluids(),
      style,
      grade,
      slots,
    );
    if (!c.ok) return this.fail(p, c.reason);
    this.lay(p, ma.id, mb.id, c.path.length, c.cost, style, grade, c.slots);
    // A line goes on from a support; after a pump or turbine it starts again where it came from (to branch).
    this.d.send(p, { t: "piped", ok: true, end: mb.type === "pipe_support" ? mb.id : ma.id });
  }

  /**
   * Place a support at (x, z) (squared up with `from` for a 90° pipe), raised `at.rise` or stacked on support
   * `at.on`'s column (stacking/stacks.ts), and lay a pipe to it from `from`: both or neither.
   */
  support(
    p: ServerPlayer,
    from: number,
    aimX: number,
    aimZ: number,
    at: SupportAt = {},
    grade: Grade = 1,
    aSlot?: number,
  ) {
    const { style } = at;
    const mf = this.machines.all.get(from);
    if (!mf) return this.fail(p, t("works.machineGone"));
    if (!this.near(p, mf)) return this.fail(p, t("works.nearMachine"));
    const free = { ...pipeSupportSpot(mf, this.d.world, aimX, aimZ, style, aSlot), rot: 0 };
    const all = this.machines.all;
    const floorY = (x: number, z: number, l: number) => this.d.floorY?.(x, z, l);
    const spot = pickSupportSpot("pipe_support", free, at, all.get(at.on ?? -1), all.values(), this.d.world, floorY);
    if (typeof spot === "string") return this.fail(p, spot);
    const { x, z, rise, level } = spot;
    const y = supportY(this.d.world, x, z, rise, floorY(x, z, level ?? p.state.y));
    const probe = { id: -1, type: "pipe_support" as const, x, z, rot: 0, y };
    const c = checkPipe(this.d.world, mf, probe, this.sim.all.values(), p.inventory, 1, this.fluids(), style, grade, {
      aSlot,
    });
    if (!c.ok) return this.fail(p, c.reason);
    const s = this.place(p, x, z, 0, { rise, level });
    if (typeof s === "string") return this.fail(p, s);
    // Supports never snap, so the pipe checked against the probe is the one to lay.
    this.lay(p, mf.id, s.id, c.path.length, c.cost, style, grade, c.slots);
    this.d.send(p, { t: "piped", ok: true, end: s.id });
  }

  upgrade(p: ServerPlayer, id: number, g: Grade) {
    const line = this.sim.all.get(id);
    if (!line || g <= (line.grade ?? 1)) return;
    if (
      ![line.a, line.b].some((k) => {
        const m = this.machines.all.get(k);
        return m && this.near(p, m);
      })
    )
      return this.fail(p, t("works.nearMachines"));
    const item = pipeItem(g),
      old = pipeItem(line.grade),
      stock = p.inventory[item] ?? 0;
    if (stock < line.cost) return this.fail(p, t("rules.needPipes", { need: line.cost, have: stock }));
    p.inventory[item] = stock - line.cost;
    if (!this.d.fits(p, [[old, line.cost]])) {
      p.inventory[item] = stock;
      return this.fail(p, t("works.fullPipes"));
    }
    line.grade = g;
    this.d.give(p, old, line.cost);
    this.d.syncInventory(p);
    this.d.broadcast({ t: "pipes", list: [line] });
  }
  unpipe(p: ServerPlayer, id: number) {
    const pipe = this.sim.all.get(id);
    const ends = pipe ? [this.machines.all.get(pipe.a), this.machines.all.get(pipe.b)] : [];
    if (!pipe || !ends.some((m) => m && this.near(p, m))) return;
    const r = this.removal([pipe]);
    if (!this.d.fits(p, r.back)) return this.fail(p, t("works.fullPipes"));
    r.apply();
    for (const [item, n] of r.back) this.d.give(p, item, n);
  }

  /**
   * Taking up `pipes` (`keep`: a machine being dismantled, not counted as a bare
   * support): their pipe items, and every support left with no pipe.
   */
  removal(pipes: PipeState[], keep?: number): PipeRemoval {
    const ids = new Set(pipes.map((p) => p.id));
    const bare = [...new Set(pipes.flatMap((p) => [p.a, p.b]))]
      .map((id) => this.machines.all.get(id))
      .filter((m): m is MachineState => !!m && m.id !== keep && m.type === "pipe_support")
      .filter((m) => this.sim.of(m.id).every((p) => ids.has(p.id)))
      .filter((m) => !carriesAnother(m, this.machines.all.values(), this.d.world)); // one stacked on it: it stays
    const back: Array<[ItemId, number]> = [];
    for (const g of GRADES) {
      const count = pipes.reduce((n, p) => n + ((p.grade ?? 1) === g ? p.cost : 0), g === 1 ? bare.length : 0);
      if (count) back.push([pipeItem(g), count]);
    }
    const apply = () => {
      for (const p of pipes) this.sim.remove(p.id);
      if (pipes.length) this.d.broadcast({ t: "unpipe", ids: [...ids] });
      for (const s of bare) {
        this.machines.remove(s.id);
        this.d.broadcast({ t: "unmachine", id: s.id });
      }
    };
    return { back, apply };
  }

  /** Take the pipe items and lay the pipe (rules already checked). */
  private lay(
    p: ServerPlayer,
    a: number,
    b: number,
    length: number,
    cost: number,
    style?: RouteStyle,
    grade: Grade = 1,
    slots: Slots = {},
  ) {
    const item = pipeItem(grade);
    p.inventory[item] = (p.inventory[item] ?? 0) - cost;
    const pipe = this.sim.add(a, b, length, cost, style, grade, slots);
    this.d.syncInventory(p);
    this.d.broadcast({ t: "pipes", list: [pipe] });
  }

  /** What each pipe network carries now (water and gas never meet). */
  private fluids() {
    return fluidLookup(this.machines.all.values(), this.sim.all.values());
  }

  private near(p: ServerPlayer, m: MachineState) {
    return Math.hypot(p.state.x - m.x, p.state.z - m.z) <= PIPE_REACH + MACHINES[m.type].radius;
  }

  private fail(p: ServerPlayer, reason: string) {
    this.d.send(p, { t: "piped", ok: false, reason });
  }
}
