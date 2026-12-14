import { MACHINES } from "../../shared/data/machines";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import { isConsumer } from "../../shared/rules/network";
import { checkWire, maxSpan } from "../../shared/rules/wiring";
import type { ServerPlayer } from "../state/players";
import type { BuildDeps } from "./BuildSystem";
import type { MachineSim } from "./MachineSim";

/** Players reach machines they wire from this far beyond the longest span the cable may have. */
const WIRE_SLACK = 9;

/** What may be placed at the end of a new span: a pole, or a high-voltage tower. */
export type PoleKind = "pole" | "power_tower";
/** Places a machine for a player, or says why not. */
export type Placer = (p: ServerPlayer, item: PoleKind, x: number, z: number, rot: number) => MachineState | string;

/**
 * Power cables: running them between machines (paying one cable item per started
 * 4 m), placing a pole at the end of a new span, cutting them (items back) and
 * removing all of a machine's cables when it is dismantled.
 */
export class WireSystem {
  constructor(
    private readonly sim: MachineSim,
    private readonly d: BuildDeps,
    private readonly place: Placer,
  ) {}

  wire(p: ServerPlayer, a: number, b: number) {
    const ma = this.sim.all.get(a);
    const mb = this.sim.all.get(b);
    if (!ma || !mb) return this.fail(p, t("works.machineGone"));
    const reach = maxSpan(ma, mb);
    if (!this.near(p, ma, reach) || !this.near(p, mb, reach)) return this.fail(p, t("works.nearMachines"));
    if (!this.connect(p, ma, mb)) return;
    // A line ends at a machine that draws power: the next cable starts again from the source.
    this.d.send(p, { t: "wired", ok: true, end: isConsumer(mb) ? ma.id : mb.id });
  }

  /**
   * Place a pole (or tower) kit and run a cable to it from `from`: both or neither (every check runs before
   * building). From a tower to a new tower the span may be TOWER_SPAN.
   */
  wirePole(p: ServerPlayer, from: number, x: number, z: number, rot: number, kind: PoleKind = "pole") {
    const mf = this.sim.all.get(from);
    if (!mf) return this.fail(p, t("works.machineGone"));
    if (!this.near(p, mf, maxSpan(mf, { type: kind }))) return this.fail(p, t("works.nearMachine"));
    if ((p.inventory[kind] ?? 0) < 1) return this.fail(p, kind === "pole" ? t("works.noPoles") : t("works.noTowers"));
    // Check the span against where the pole would stand before building anything.
    const probe = checkWire(mf, { id: -1, type: kind, x, z }, this.sim.cables.values(), p.inventory);
    if (!probe.ok) return this.fail(p, probe.reason);
    const pole = this.place(p, kind, x, z, rot);
    if (typeof pole === "string") return this.fail(p, pole);
    // A brand-new pole has no cables and `from` was checked above, in this same step: nothing can fail now.
    this.pay(p, mf, pole, probe.cost);
    this.d.send(p, { t: "wired", ok: true, end: pole.id });
  }

  unwire(p: ServerPlayer, id: number) {
    const c = this.sim.cables.get(id);
    const ends = c ? [this.sim.all.get(c.a), this.sim.all.get(c.b)] : [];
    const [a, b] = ends;
    if (!c || !a || !b || !ends.some((m) => m && this.near(p, m, maxSpan(a, b)))) return;
    if (!this.d.fits(p, [["cable", c.cost]])) return this.fail(p, t("works.fullRolls"));
    this.sim.removeCable(id);
    this.d.broadcast({ t: "uncable", ids: [id] });
    this.d.give(p, "cable", c.cost);
  }

  /** Remove every cable of a machine; returns the cable items they used. */
  cutAll(machine: number): number {
    const cut = this.sim.cablesOf(machine);
    for (const c of cut) this.sim.removeCable(c.id);
    if (cut.length) this.d.broadcast({ t: "uncable", ids: cut.map((c) => c.id) });
    return cut.reduce((n, c) => n + c.cost, 0);
  }

  private connect(p: ServerPlayer, a: MachineState, b: MachineState): boolean {
    const w = checkWire(a, b, this.sim.cables.values(), p.inventory);
    if (!w.ok) {
      this.fail(p, w.reason);
      return false;
    }
    this.pay(p, a, b, w.cost);
    return true;
  }

  /** Take the cable items and hang the cable (rules already checked). */
  private pay(p: ServerPlayer, a: MachineState, b: MachineState, cost: number) {
    p.inventory.cable = (p.inventory.cable ?? 0) - cost;
    const c = this.sim.addCable(a.id, b.id, cost);
    this.d.syncInventory(p);
    this.d.broadcast({ t: "cables", list: [c] });
  }

  /** Within reach of `m` to wire it with a span of up to `span` m (the longest that cable may be, plus slack). */
  private near(p: ServerPlayer, m: MachineState, span: number) {
    return Math.hypot(p.state.x - m.x, p.state.z - m.z) <= span + WIRE_SLACK + MACHINES[m.type].radius;
  }

  private fail(p: ServerPlayer, reason: string) {
    this.d.send(p, { t: "wired", ok: false, reason });
  }
}
