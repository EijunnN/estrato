import type { ItemId } from "../../shared/data/items";
import type { FluidKind } from "../../shared/fluids/kinds";
import type { MachineState } from "../../shared/net/protocol";
import { canProcess, processOf, stall } from "../../shared/petro/process";
import { isPlant } from "../../shared/petro/types";

/** What a plant reports as made: items as the industry counts them, and litres of each fluid. */
export type Made = (item: ItemId, n: number) => void;
export type Gave = (fluid: FluidKind, litres: number) => void;

/**
 * Run a powered plant for `dt` at `factor` of full power: when a cycle completes and everything it makes still fits,
 * its solids and fluids are used and its products appear, all at once. With an outlet full it stops where it is and
 * loses nothing: the cycle completes as soon as there is room. True if what players see changed.
 */
export function runProcess(m: MachineState, factor: number, dt: number, produced?: Made, gave?: Gave): boolean {
  const r = processOf(m);
  if (!r) return false;
  const before = Math.floor(m.progress * 10);
  m.progress += (factor * dt) / r.seconds;
  let done = false;
  while (m.progress >= 1 && canProcess(m)) {
    const held = m.fluids ?? {};
    m.fluids = held;
    for (const [item, n] of r.uses) m.input[item] = (m.input[item] ?? 0) - n;
    for (const [fluid, n] of r.fluids) held[fluid] = Math.max(0, (held[fluid] ?? 0) - n);
    for (const [item, n] of r.makes) {
      m.output[item] = (m.output[item] ?? 0) + n;
      produced?.(item, n);
    }
    for (const [fluid, n] of r.gives) {
      held[fluid] = (held[fluid] ?? 0) + n;
      gave?.(fluid, n);
    }
    m.progress -= 1;
    done = true;
  }
  if (!canProcess(m)) m.progress = 0;
  return done || Math.floor(m.progress * 10) !== before;
}

/** First plant id if a plant (not paused) stands with a fluid outlet full: a by-product nobody stores, burns, cracks or treats. */
export function clogged(machines: Iterable<MachineState>, eligible?: (m: MachineState) => boolean): number | undefined {
  for (const m of machines) {
    if (isPlant(m.type) && !m.standby && stall(m)?.why === "outlet" && (!eligible || eligible(m))) return m.id;
  }
}
