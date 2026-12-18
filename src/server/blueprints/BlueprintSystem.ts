import { type Blueprint, countPieces, LIMIT } from "../../shared/blueprints/blueprint";
import { isBlueprint } from "../../shared/blueprints/codec";
import type { BlueprintClientMsg } from "../../shared/blueprints/msgs";
import { missing, planStamp } from "../../shared/blueprints/plan";
import type { ItemId } from "../../shared/data/items";
import { freshTech } from "../../shared/data/tech";
import { t } from "../../shared/i18n/t";
import type { ClientMsg } from "../../shared/net/protocol";
import { obstructions } from "../belts/obstructions";
import type { BuildDeps, BuildSystem } from "../machines/BuildSystem";
import type { ServerPlayer } from "../state/players";

export class BlueprintSystem {
  private plans = new Map<string, Blueprint>();
  constructor(
    private build: BuildSystem,
    private d: BuildDeps,
  ) {}
  list() {
    return [...this.plans.values()];
  }
  load(list?: Blueprint[]) {
    this.plans.clear();
    if (Array.isArray(list)) for (const p of list.slice(0, LIMIT.plans)) if (isBlueprint(p)) this.plans.set(p.id, p);
  }
  handles(msg: ClientMsg): msg is BlueprintClientMsg {
    return msg.t === "bp_save" || msg.t === "bp_delete" || msg.t === "bp_stamp";
  }
  handle(p: ServerPlayer, msg: BlueprintClientMsg) {
    if (msg.t === "bp_stamp")
      return this.stamp(p, msg.id, msg.x, msg.y, msg.z, msg.rot, msg.fine === true, msg.robots === true);
    if (msg.t === "bp_save") {
      if (!isBlueprint(msg.bp)) return this.result(p, t("works.badBlueprint"));
      if (this.plans.size >= LIMIT.plans && !this.plans.has(msg.bp.id)) return this.result(p, t("works.roomFull"));
      this.plans.set(msg.bp.id, { ...msg.bp, author: p.info.name });
    } else if (!this.plans.delete(msg.id)) return this.result(p, t("works.planGone"));
    this.d.broadcast({ t: "blueprints", list: this.list() });
    this.result(p);
  }
  private result(p: ServerPlayer, reason?: string, placed?: number, robots?: boolean) {
    this.d.send(p, { t: "bp_result", ok: !reason, reason, placed, ...(robots ? { robots } : {}) });
  }
  /** `robots`: hand the stamp to the roboports (also done when the player lacks materials the storages have). */
  stamp(p: ServerPlayer, id: string, x: number, y: number, z: number, rot: number, fine = false, robots = false) {
    const bp = this.plans.get(id);
    if (!bp) return this.result(p, t("works.planGone"));
    if (
      ![x, y, z].every((v) => Number.isFinite(v) && Math.abs(v) < 1e7) ||
      !Number.isInteger(rot) ||
      rot < 0 ||
      rot > 3
    )
      return this.result(p, t("works.badPosition"));
    const at = { x, y, z, rot, fine };
    const byRobots = () => (this.d.robotStamp ? this.d.robotStamp(p, bp, at) : t("works.needRoboTower"));
    if (robots) return this.result(p, byRobots() ?? undefined, countPieces(bp), true);
    const { machines, belts, pipes, trees, structures } = this.build;
    const plan = planStamp(
      bp,
      { x, y, z, rot, fine },
      {
        world: this.d.world,
        blocked: obstructions(this.d.world, machines.all, belts.all),
        inventory: p.inventory,
        tech: this.d.research?.state ?? freshTech(),
        machines: machines.all.values(),
        structures: structures.all.values(),
        felled: (t) => trees.felled.has(t),
        from: p.state,
        alts: this.d.alts,
      },
    );
    // Short of materials (the same sentence in whichever language is being answered): the bots may still do it.
    if (plan.reason === missing(plan.cost, p.inventory) && byRobots() === null)
      return this.result(p, undefined, countPieces(bp), true);
    if (plan.reason) return this.result(p, plan.reason);
    // Synchronous commit. Only allocation primitives below, no callbacks or network events until all IDs exist.
    for (const key of Object.keys(plan.cost) as ItemId[]) p.inventory[key] = p.inventory[key]! - plan.cost[key]!;
    const pieces = plan.structures.map((s) => structures.insert(s));
    const built = plan.machines.map((m) => {
      const placed = machines.add(m.type, m.x, m.z, m.rot, p.info.hue, null);
      if (Math.abs(m.y - this.d.world.height(m.x, m.z)) > 1e-6 || this.d.floorY?.(m.x, m.z, m.y) !== undefined)
        placed.y = m.y;
      const { type, dx, dy, dz, rot, ...config } = bp.machines[m.id]!;
      if (config.filters) config.filters = [...config.filters];
      return Object.assign(placed, config);
    });
    const real = (i: number) => built[i]!.id;
    const routes = plan.belts.map((b) =>
      belts.add(
        { from: real(b.from), to: real(b.to), fromPort: b.fromPort, toPort: b.toPort },
        b.length,
        b.cost,
        b.tier,
        b.style,
      ),
    );
    const lines = plan.pipes.map((l) => pipes.add(real(l.a), real(l.b), l.length, l.cost, l.style, l.grade, l));
    const wires = plan.cables.map((l) => machines.addCable(real(l.a), real(l.b), l.cost));
    this.d.broadcast({ t: "structures", list: pieces });
    this.d.broadcast({ t: "machines", list: built });
    this.d.broadcast({ t: "belts", list: routes });
    this.d.broadcast({ t: "pipes", list: lines });
    this.d.broadcast({ t: "cables", list: wires });
    this.d.syncInventory(p);
    this.result(p, undefined, countPieces(bp));
  }
}
