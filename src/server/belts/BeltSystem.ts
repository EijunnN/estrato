import type { ItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import type { BeltState, MachineState } from "../../shared/net/protocol";
import { BELT, checkBelt, portEnd } from "../../shared/rules/belts";
import type { BuildDeps } from "../machines/BuildSystem";
import { contents } from "../machines/consumers";
import type { MachineSim } from "../machines/MachineSim";
import type { ServerPlayer } from "../state/players";
import type { BeltEnds, BeltSim } from "./BeltSim";

/** Players reach the ports they lay belt between from this far beyond a full span. */
const BELT_REACH = BELT.MAX_SPAN + 9;

/** Places a belt support for a player, or says why not. */
export type SupportPlacer = (p: ServerPlayer, x: number, z: number, rot: number) => MachineState | string;

/** Removing some belts: what goes back to the player, and doing it. */
export interface BeltRemoval {
  back: Array<[ItemId, number]>;
  apply(): void;
}

/**
 * Laying conveyor belts by hand (paying one belt item per started 2 m),
 * placing a support at the end of a new span to keep going, and taking belts
 * up: their belt items and whatever rides them go back to the player, and a
 * support left with no belt goes back into the inventory too.
 */
export class BeltSystem {
  constructor(
    readonly sim: BeltSim,
    private readonly machines: MachineSim,
    private readonly d: BuildDeps,
    private readonly place: SupportPlacer,
  ) {}

  belt(p: ServerPlayer, a: number, aPort: number, b: number, bPort: number) {
    const ma = this.machines.all.get(a);
    const mb = this.machines.all.get(b);
    if (!ma || !mb) return this.fail(p, "Esa máquina ya no existe");
    if (!this.near(p, ma) || !this.near(p, mb)) return this.fail(p, "Acércate más a las máquinas");
    const c = checkBelt(this.d.world, ma, aPort, mb, bPort, this.sim.all.values(), p.inventory);
    if (!c.ok) return this.fail(p, c.reason);
    this.lay(p, c, c.path.length, c.cost);
    const to = this.machines.all.get(c.to);
    this.d.send(p, { t: "belted", ok: true, end: to?.type === "support" ? to.id : undefined });
  }

  /** Place a support at (x, z) facing the span and lay a belt to it from an output: both or neither. */
  support(p: ServerPlayer, from: number, fromPort: number, x: number, z: number) {
    const mf = this.machines.all.get(from);
    if (!mf) return this.fail(p, "Esa máquina ya no existe");
    if (!this.near(p, mf)) return this.fail(p, "Acércate más a la máquina");
    const start = portEnd(mf, fromPort, this.d.world);
    if (!start || MACHINES[mf.type].ports[fromPort]?.kind !== "out") return this.fail(p, "Empieza en una salida");
    const rot = Math.atan2(x - start.x, z - start.z); // its input (local -Z) faces back along the span
    const probe = { id: -1, type: "support" as const, x, z, rot, y: this.d.floorY?.(x, z, p.state.y) };
    const c = checkBelt(this.d.world, mf, fromPort, probe, 0, this.sim.all.values(), p.inventory, 1);
    if (!c.ok) return this.fail(p, c.reason);
    const s = this.place(p, x, z, rot);
    if (typeof s === "string") return this.fail(p, s);
    // Supports never snap, so the belt checked against the probe is the one to lay.
    this.lay(p, { ...c, to: s.id }, c.path.length, c.cost);
    this.d.send(p, { t: "belted", ok: true, end: s.id });
  }

  unbelt(p: ServerPlayer, id: number) {
    const b = this.sim.all.get(id);
    const ends = b ? [this.machines.all.get(b.from), this.machines.all.get(b.to)] : [];
    if (!b || !ends.some((m) => m && this.near(p, m))) return;
    const r = this.removal([b]);
    if (!this.d.fits(p, r.back)) return this.fail(p, "Inventario lleno: no cabe lo que lleva la cinta");
    r.apply();
    for (const [item, n] of r.back) this.d.give(p, item, n);
  }

  /**
   * Taking up `belts` (`keep`: a machine being dismantled, not counted as a bare
   * support): their belt items, what rides them, and every support left with no belt.
   */
  removal(belts: BeltState[], keep?: number): BeltRemoval {
    const ids = new Set(belts.map((b) => b.id));
    const back: Array<[ItemId, number]> = [];
    if (belts.length) back.push(["belt", belts.reduce((n, b) => n + b.cost, 0)]);
    for (const b of belts) for (const it of b.items) back.push([it.item, 1]);
    const bare = [...new Set(belts.flatMap((b) => [b.from, b.to]))]
      .map((id) => this.machines.all.get(id))
      .filter((m): m is MachineState => !!m && m.id !== keep && m.type === "support")
      .filter((m) => this.sim.of(m.id).every((b) => ids.has(b.id)));
    for (const s of bare) back.push(["belt", 1], ...contents(s));
    const apply = () => {
      for (const b of belts) this.sim.remove(b.id);
      if (belts.length) this.d.broadcast({ t: "unbelt", ids: [...ids] });
      for (const s of bare) {
        this.machines.remove(s.id);
        this.d.broadcast({ t: "unmachine", id: s.id });
      }
    };
    return { back, apply };
  }

  /** Take the belt items and lay the belt (rules already checked). */
  private lay(p: ServerPlayer, ends: BeltEnds, length: number, cost: number) {
    p.inventory.belt = (p.inventory.belt ?? 0) - cost;
    const b = this.sim.add(ends, length, cost);
    this.d.syncInventory(p);
    this.d.broadcast({ t: "belts", list: [b] });
  }

  private near(p: ServerPlayer, m: MachineState) {
    return Math.hypot(p.state.x - m.x, p.state.z - m.z) <= BELT_REACH + MACHINES[m.type].radius;
  }

  private fail(p: ServerPlayer, reason: string) {
    this.d.send(p, { t: "belted", ok: false, reason });
  }
}
