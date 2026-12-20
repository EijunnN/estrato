import { MACHINES } from "../../shared/data/machines";
import { FLUIDS } from "../../shared/fluids/kinds";
import type { MachineState } from "../../shared/net/protocol";
import type { RoverState } from "../../shared/vehicles/rover";
import { burnerFuels } from "./burner";

/**
 * A refuelling station fills the Rover parked beside it from its own tank: PUMP litres per second of power it was
 * given, each litre worth ENGINE times what it gives a generator (an engine wastes less than a boiler), up to FULL
 * megajoules in the Rover's tank. Refined fuel takes a Rover further than any solid fuel; turbofuel, twice as far.
 */
export const REFUEL = { REACH: 7, PUMP: 4, ENGINE: 4, FULL: 2400 } as const;

export function refuel(
  machines: Iterable<MachineState>,
  rovers: RoverState[],
  touch: (id: number) => void,
  publish: (r: RoverState) => void,
) {
  for (const m of machines) {
    if (m.type !== "fuel_station") continue;
    const fuel = burnerFuels(m).find((k) => (m.fluids?.[k] ?? 0) > 0.01);
    const reach = MACHINES.fuel_station.radius + REFUEL.REACH;
    const near = (r: RoverState) => Math.hypot(r.x - m.x, r.z - m.z) < reach;
    const r = fuel ? rovers.find((v) => !v.kind && !v.speed && v.fuelMJ < REFUEL.FULL - 1 && near(v)) : undefined;
    if ((m.recharge ?? 0) !== (r ? 1 : 0)) {
      m.recharge = r ? 1 : 0;
      touch(m.id);
    }
    if (!r || !fuel || !m.fluids || m.progress <= 0) continue;
    const worth = FLUIDS[fuel].mj * REFUEL.ENGINE;
    const litres = Math.min(m.fluids[fuel] ?? 0, m.progress * REFUEL.PUMP, (REFUEL.FULL - r.fuelMJ) / worth);
    m.progress = 0;
    m.fluids[fuel] = (m.fluids[fuel] ?? 0) - litres;
    const shown = Math.floor(r.fuelMJ / 40);
    r.fuelMJ += litres * worth;
    touch(m.id);
    if (Math.floor(r.fuelMJ / 40) !== shown || r.fuelMJ >= REFUEL.FULL - 1) publish(r);
  }
}
