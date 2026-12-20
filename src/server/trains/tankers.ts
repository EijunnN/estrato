import { MACHINES } from "../../shared/data/machines";
import { type FluidKind, isFluid } from "../../shared/fluids/kinds";
import type { MachineState } from "../../shared/net/protocol";
import { TANKER } from "../../shared/trains/motion";
import type { TrainMode, TrainState } from "../../shared/trains/trainState";
import { network } from "../freight/nodes";
import type { MachineSim } from "../machines/MachineSim";

/** A saved tank wagon made safe: a known fluid (or none) and litres within the wagon. */
export function cleanTank(raw: unknown): TrainState["tank"] {
  if (!raw || typeof raw !== "object") return undefined;
  const { fluid, litres } = raw as { fluid?: unknown; litres?: unknown };
  const n = typeof litres === "number" && Number.isFinite(litres) ? Math.max(0, Math.min(TANKER.CAPACITY, litres)) : 0;
  return isFluid(fluid) && n > 0 ? { fluid, litres: n } : { fluid: null, litres: 0 };
}

/**
 * Tank wagons and the liquid stations that serve them. A liquid station works for the train station it stands by
 * (within TANKER.RANGE) and does what that station does: loading, it takes fluid from its pipe and pumps it into the
 * tank wagon of the train stopped there; unloading, it empties the wagon into its own tank and gives it to its pipe.
 * One fluid per wagon; what does not fit stays where it is, so nothing is ever lost.
 */
export class Tankers {
  private docks = new Map<number, MachineState[]>();
  private seen = -1;
  constructor(private readonly machines: MachineSim) {}

  /** The liquid stations that work for train station `id`. */
  of(id: number): MachineState[] {
    if (this.seen !== this.machines.rev) {
      this.seen = this.machines.rev;
      this.docks = new Map();
      const all = [...this.machines.all.values()];
      const stations = all.filter((m) => m.type === "train_station");
      for (const d of all) {
        if (d.type !== "fluid_dock") continue;
        const near = stations
          .map((s) => [s, Math.hypot(s.x - d.x, s.z - d.z)] as const)
          .filter(([, dist]) => dist <= TANKER.RANGE)
          .sort((a, b) => a[1] - b[1])[0]?.[0];
        if (near) this.docks.set(near.id, [...(this.docks.get(near.id) ?? []), d]);
      }
    }
    return this.docks.get(id) ?? [];
  }

  /** Litres of what train `t` carries that the liquid stations of `station` could still take. */
  room(station: number, t: TrainState): number {
    const fluid = t.tank?.fluid;
    if (!fluid || !t.tank?.litres) return 0;
    return this.of(station).reduce((n, d) => n + (this.takes(d, fluid) ? MACHINES.fluid_dock.tank - d.water : 0), 0);
  }

  /** Move fluid between station `s`'s docks and the wagon for `dt`; true while something moved. */
  transfer(
    t: Pick<TrainState, "tank">,
    s: MachineState,
    act: TrainMode,
    dt: number,
    capacity: number = TANKER.CAPACITY,
  ): boolean {
    const tank = t.tank;
    if (!tank) return false;
    let moved = false;
    for (const d of this.of(s.id)) {
      if (!d.powered || d.standby) continue;
      const fluid = act === "load" ? d.fluid : tank.fluid;
      if (!fluid || (act === "load" && tank.fluid && tank.litres > 0 && tank.fluid !== fluid)) continue;
      if (act === "unload" && !this.takes(d, fluid)) continue;
      const [have, free] =
        act === "load" ? [d.water, capacity - tank.litres] : [tank.litres, MACHINES.fluid_dock.tank - d.water];
      const n = Math.min(have, free, TANKER.RATE * dt);
      if (n <= 1e-9) continue;
      const sign = act === "load" ? 1 : -1;
      tank.litres = Math.max(0, tank.litres + sign * n);
      tank.fluid = tank.litres > 1e-9 ? fluid : null;
      d.water = Math.max(0, d.water - sign * n);
      d.fluid = d.water > 1e-9 ? fluid : null;
      this.machines.touch(d.id);
      moved = true;
    }
    return moved;
  }

  /** Each liquid station does what its train station does, and shows whether a wagon is being served. */
  sync(standing: (station: number) => TrainState | undefined) {
    const stations = network(this.machines).stations;
    const trucks = new Set<number>();
    for (const s of stations) {
      const r = s.road;
      if (!r?.tank || r.returning) continue;
      if (r.progress === 0) trucks.add(s.id);
      if (r.progress === 1) trucks.add(r.to);
    }
    for (const s of stations) {
      const train = standing(s.id);
      const mode = s.trainMode ?? "load";
      const status =
        trucks.has(s.id) || (train?.tank && s.trainLine === train.line)
          ? mode === "load"
            ? "loading"
            : "unloading"
          : "empty";
      for (const d of this.of(s.id)) {
        if (d.trainMode === mode && d.trainStatus === status) continue;
        Object.assign(d, { trainMode: mode, trainStatus: status });
        this.machines.touch(d.id);
      }
    }
  }

  private takes(d: MachineState, fluid: FluidKind) {
    return !d.fluid || d.water <= 1e-9 || d.fluid === fluid;
  }
}
