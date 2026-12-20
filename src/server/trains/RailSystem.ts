import type { ItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { obstructsRoad } from "../../shared/freight/corridor";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";
import { RAIL } from "../../shared/trains/railCurve";
import { checkRail, pillarProbe, type RailState } from "../../shared/trains/rails";
import { crossesTrack } from "../freight/road";
import type { BuildDeps } from "../machines/BuildSystem";
import type { MachineSim } from "../machines/MachineSim";
import type { ServerPlayer } from "../state/players";
import type { RailNet } from "./RailNet";

/** Players reach the stations and pillars they lay rail between from this far beyond a full span. */
const RAIL_REACH = RAIL.MAX_SPAN + 9;

/** Places a rail pillar for a player (turned `rot`), or says why not. */
export type PillarPlacer = (p: ServerPlayer, x: number, z: number, rot: number) => MachineState | string;

/** Taking some rails up: what goes back to the player, and doing it. */
export interface Removal {
  back: Array<[ItemId, number]>;
  apply(): void;
}

/**
 * Laying track by hand (one rail item per started 6 m), placing a pillar at the end of a new rail to carry the line on
 * (over land, a foundation or water: a bridge), and taking rails up, which returns their rail items and any pillar
 * left with no rail: all of it or nothing, never under a train.
 */
export class RailSystem {
  constructor(
    private readonly net: RailNet,
    private readonly machines: MachineSim,
    private readonly d: BuildDeps,
    private readonly place: PillarPlacer,
    private readonly inUse: (rail: number) => boolean,
  ) {}

  rail(p: ServerPlayer, a: number, b: number) {
    const ma = this.machines.all.get(a);
    const mb = this.machines.all.get(b);
    if (!ma || !mb) return this.fail(p, t("fleet.gone"));
    if (!this.near(p, ma) || !this.near(p, mb)) return this.fail(p, t("fleet.getCloser"));
    const c = checkRail(this.d.world, ma, mb, this.net.all.values(), p.inventory);
    if (!c.ok) return this.fail(p, c.reason);
    if (obstructsRoad(this.machines.all.values(), this.d.world, (r) => crossesTrack(r, c.path)))
      return this.fail(p, t("industry.atlasBlocked"));
    this.lay(p, ma.id, c.aPort, mb.id, c.bPort, c.path.length, c.cost);
    this.d.send(p, { t: "railed", ok: true, end: mb.type === "rail_pillar" ? mb.id : ma.id });
  }

  /** Place a pillar at (x, z) and lay a rail to it from `from`: both or neither. */
  pillar(p: ServerPlayer, from: number, x: number, z: number) {
    const mf = this.machines.all.get(from);
    if (!mf) return this.fail(p, t("fleet.gone"));
    if (!this.near(p, mf)) return this.fail(p, t("fleet.getCloser"));
    const probe = pillarProbe(this.d.world, mf, x, z, this.d.floorY?.(x, z, p.state.y));
    const c = checkRail(this.d.world, mf, probe, this.net.all.values(), p.inventory, 1);
    if (!c.ok) return this.fail(p, c.reason);
    if (obstructsRoad(this.machines.all.values(), this.d.world, (r) => crossesTrack(r, c.path)))
      return this.fail(p, t("industry.atlasBlocked"));
    const s = this.place(p, x, z, probe.rot);
    if (typeof s === "string") return this.fail(p, s);
    // Pillars never snap, so the rail checked against the probe is the one to lay.
    this.lay(p, mf.id, c.aPort, s.id, c.bPort, c.path.length, c.cost);
    this.d.send(p, { t: "railed", ok: true, end: s.id });
  }

  unrail(p: ServerPlayer, id: number) {
    const rail = this.net.all.get(id);
    const ends = rail ? [this.machines.all.get(rail.a), this.machines.all.get(rail.b)] : [];
    if (!rail || !ends.some((m) => m && this.near(p, m))) return;
    const r = this.removal([rail]);
    if (!r) return this.fail(p, t("fleet.trainOnTrack"));
    if (!this.d.fits(p, r.back)) return this.fail(p, t("fleet.invFullRails"));
    r.apply();
    for (const [item, n] of r.back) this.d.give(p, item, n);
  }

  /**
   * Taking up `rails` (`keep`: a station being dismantled, not counted as a bare pillar): their rail items and every
   * pillar left with no rail; null if a train runs on one of them.
   */
  removal(rails: RailState[], keep?: number): Removal | null {
    if (rails.some((r) => this.inUse(r.id))) return null;
    const ids = new Set(rails.map((r) => r.id));
    const bare = [...new Set(rails.flatMap((r) => [r.a, r.b]))]
      .map((id) => this.machines.all.get(id))
      .filter((m): m is MachineState => !!m && m.id !== keep && m.type === "rail_pillar")
      .filter((m) => this.net.of(m.id).every((r) => ids.has(r.id)));
    const items = rails.reduce((n, r) => n + r.cost, 0) + bare.length;
    const back: Array<[ItemId, number]> = items > 0 ? [["rail", items]] : [];
    const apply = () => {
      for (const r of rails) this.net.remove(r.id);
      if (rails.length) this.d.broadcast({ t: "unrail", ids: [...ids] });
      for (const s of bare) {
        this.machines.remove(s.id);
        this.d.broadcast({ t: "unmachine", id: s.id });
      }
    };
    return { back, apply };
  }

  /** Take the rail items and lay the rail (rules already checked). */
  private lay(p: ServerPlayer, a: number, aPort: number, b: number, bPort: number, length: number, cost: number) {
    p.inventory.rail = (p.inventory.rail ?? 0) - cost;
    const rail = this.net.add(a, aPort, b, bPort, Math.round(length * 100) / 100, cost);
    this.d.syncInventory(p);
    this.d.broadcast({ t: "rails", list: [rail] });
  }

  private near(p: ServerPlayer, m: MachineState) {
    return Math.hypot(p.state.x - m.x, p.state.z - m.z) <= RAIL_REACH + MACHINES[m.type].radius;
  }

  private fail(p: ServerPlayer, reason: string) {
    this.d.send(p, { t: "railed", ok: false, reason });
  }
}
