import type { ItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { BELT_ITEM, BELT_TIERS, type BeltTier, beltRank, beltTier, portKindOf } from "../../shared/data/ports";
import { t } from "../../shared/i18n/t";
import type { BeltState, MachineState } from "../../shared/net/protocol";
import { type RouteStyle, supportSpot } from "../../shared/routing/route";
import { BELT, BELT_WORD, checkBelt, lacks, portEnd } from "../../shared/rules/belts";
import { carriesAnother, pickSupportSpot, type SupportAt, supportY } from "../../shared/stacking/stacks";
import type { BuildDeps } from "../machines/BuildSystem";
import { contents } from "../machines/consumers";
import type { MachineSim } from "../machines/MachineSim";
import type { ServerPlayer } from "../state/players";
import type { BeltEnds, BeltSim } from "./BeltSim";
import { takeFromBelt } from "./beltTake";
import { obstructions } from "./obstructions";

/** Players reach the ports they lay belt between from this far beyond a full span. */
const BELT_REACH = BELT.MAX_SPAN + 9;

/** Places a belt or pipe support for a player (raised `rise`, its floor picked at `level`), or says why not. */
export type SupportPlacer = (
  p: ServerPlayer,
  x: number,
  z: number,
  rot: number,
  at?: { rise?: number; level?: number },
) => MachineState | string;

/** Removing some belts: what goes back to the player, and doing it. */
export interface BeltRemoval {
  back: Array<[ItemId, number]>;
  apply(): void;
}

/**
 * Laying conveyor belts by hand (paying one belt item per started 2 m: belt2
 * for a Mk2, grav_conduit for a conduit), placing a support at the end of a new span to keep going (a plain
 * belt, whatever the tier), turning a belt into a Mk2 or a conduit where it lies, and
 * taking belts up: their belt items and whatever rides them go back to the
 * player, and a support left with no belt goes back into the inventory too.
 */
export class BeltSystem {
  constructor(
    readonly sim: BeltSim,
    private readonly machines: MachineSim,
    private readonly d: BuildDeps,
    private readonly place: SupportPlacer,
  ) {}

  belt(p: ServerPlayer, a: number, aPort: number, b: number, bPort: number, tier: BeltTier = 1, style?: RouteStyle) {
    const ma = this.machines.all.get(a);
    const mb = this.machines.all.get(b);
    if (!ma || !mb) return this.fail(p, t("works.machineGone"));
    if (!this.near(p, ma) || !this.near(p, mb)) return this.fail(p, t("works.nearMachines"));
    const blocked = obstructions(this.d.world, this.machines.all, this.sim.all);
    const runs = this.sim.all.values();
    const c = checkBelt(this.d.world, ma, aPort, mb, bPort, runs, p.inventory, 0, tier, style, blocked);
    if (!c.ok) return this.fail(p, c.reason);
    this.lay(p, c, c.path.length, c.cost, tier, style);
    const to = this.machines.all.get(c.to);
    this.d.send(p, { t: "belted", ok: true, end: to?.type === "support" ? to.id : undefined });
  }

  /**
   * Place a support at (x, z) facing the span (square with the mouth: 90°), raised `at.rise` or stacked on support
   * `at.on`'s column (stacking/stacks.ts), and lay a belt to it from an output: both or neither.
   */
  support(p: ServerPlayer, from: number, fromPort: number, aimX: number, aimZ: number, at: SupportAt = {}) {
    const { tier = 1, style } = at;
    const mf = this.machines.all.get(from);
    if (!mf) return this.fail(p, t("works.machineGone"));
    if (!this.near(p, mf)) return this.fail(p, t("works.nearMachine"));
    const start = portEnd(mf, fromPort, this.d.world);
    if (!start || portKindOf(mf, fromPort) !== "out") return this.fail(p, t("works.startAtOutput"));
    const free = supportSpot(start, aimX, aimZ, style); // its input (local -Z) faces back along the span
    const all = this.machines.all;
    const floorY = (x: number, z: number, l: number) => this.d.floorY?.(x, z, l);
    const spot = pickSupportSpot("support", free, at, all.get(at.on ?? -1), all.values(), this.d.world, floorY);
    if (typeof spot === "string") return this.fail(p, spot);
    const { x, z, rot, rise, level } = spot;
    const y = supportY(this.d.world, x, z, rise, floorY(x, z, level ?? p.state.y));
    const probe = { id: -1, type: "support" as const, x, z, rot, y };
    const blocked = obstructions(this.d.world, this.machines.all, this.sim.all);
    const runs = this.sim.all.values();
    const c = checkBelt(this.d.world, mf, fromPort, probe, 0, runs, p.inventory, 1, tier, style, blocked);
    if (!c.ok) return this.fail(p, c.reason);
    const s = this.place(p, x, z, rot, { rise, level });
    if (typeof s === "string") return this.fail(p, s);
    // Supports never snap, so the belt checked against the probe is the one to lay.
    this.lay(p, { ...c, to: s.id }, c.path.length, c.cost, tier, style);
    this.d.send(p, { t: "belted", ok: true, end: s.id });
  }

  unbelt(p: ServerPlayer, id: number) {
    const b = this.sim.all.get(id);
    const ends = b ? [this.machines.all.get(b.from), this.machines.all.get(b.to)] : [];
    if (!b || !ends.some((m) => m && this.near(p, m))) return;
    const r = this.removal([b]);
    if (!this.d.fits(p, r.back)) return this.fail(p, t("works.fullBeltBack"));
    r.apply();
    for (const [item, n] of r.back) this.d.give(p, item, n);
  }

  /** Pick an item off a belt by hand (beltTake.ts). */
  take(p: ServerPlayer, id: number, itemId?: number) {
    const why = takeFromBelt(this.sim, this.machines, this.d, p, id, itemId);
    if (why) this.fail(p, why);
  }

  /**
   * A belt becomes a better one where it lies, items and all (`want` 3: a conduit; left out: a Mk2): pays its cost
   * in the new kind and gives back what it was made of.
   */
  upgrade(p: ServerPlayer, id: number, want?: unknown) {
    const b = this.sim.all.get(id);
    const ends = b ? [this.machines.all.get(b.from), this.machines.all.get(b.to)] : [];
    if (!b || !ends.some((m) => m && this.near(p, m))) return;
    const [from, to] = [beltTier(b.tier), want === undefined ? 2 : beltTier(want)];
    if (from === 3) return this.fail(p, t("works.alreadyConduit"));
    if (beltRank(from) >= beltRank(to)) return this.fail(p, from === 2 ? t("works.alreadyMk2") : t("works.pickMk2"));
    const [pay, old] = [BELT_ITEM[to], BELT_ITEM[from]];
    const have = p.inventory[pay] ?? 0;
    if (have < b.cost) return this.fail(p, lacks(to, b.cost, have));
    p.inventory[pay] = have - b.cost;
    if (!this.d.fits(p, [[old, b.cost]])) {
      p.inventory[pay] = have;
      return this.fail(p, t("works.fullReturned", { what: from === 1 ? t("works.plainBelts") : BELT_WORD[from] }));
    }
    this.d.give(p, old, b.cost);
    this.d.syncInventory(p);
    const up = this.sim.setTier(b.id, to);
    if (up) this.d.broadcast({ t: "belts", list: [up] });
    this.d.send(p, { t: "belted", ok: true });
  }

  /**
   * Taking up `belts` (`keep`: a machine being dismantled, not counted as a bare
   * support): their belt items, what rides them, and every support left with no belt.
   */
  removal(belts: BeltState[], keep?: number): BeltRemoval {
    const ids = new Set(belts.map((b) => b.id));
    const back: Array<[ItemId, number]> = [];
    for (const tier of BELT_TIERS) {
      const n = belts.filter((b) => beltTier(b.tier) === tier).reduce((sum, b) => sum + b.cost, 0);
      if (n > 0) back.push([BELT_ITEM[tier], n]);
    }
    for (const b of belts) for (const it of b.items) back.push([it.item, 1]);
    const bare = [...new Set(belts.flatMap((b) => [b.from, b.to]))]
      .map((id) => this.machines.all.get(id))
      .filter((m): m is MachineState => !!m && m.id !== keep && m.type === "support")
      .filter((m) => this.sim.of(m.id).every((b) => ids.has(b.id)))
      .filter((m) => !carriesAnother(m, this.machines.all.values(), this.d.world)); // one stacked on it: it stays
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
  private lay(p: ServerPlayer, ends: BeltEnds, length: number, cost: number, tier: BeltTier, style?: RouteStyle) {
    const item = BELT_ITEM[tier];
    p.inventory[item] = (p.inventory[item] ?? 0) - cost;
    const b = this.sim.add(ends, length, cost, tier, style);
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
