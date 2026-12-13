export interface ThermalFields {
  temperature?: number;
  tripped?: boolean;
  /** Heat extraction in °C/s, or the number of connected hot loads for a tower. */
  cooling?: number;
}

import type { Cycle } from "../rules/production";
import type { Science } from "./catalog";

export const cycles: Record<Science, Cycle> = {
  deep_drill: { uses: [], makes: ["iridium", 3], extra: ["helium3", 2], seconds: 6 },
  cryostat: { uses: [["helium3", 1]], fluid: ["gas", 6], makes: ["coolant", 4], seconds: 6 },
  cooling_tower: { uses: [["coolant", 2]], fluid: ["water", 10], makes: ["coolant", 1], seconds: 20 },
  accelerator: {
    uses: [
      ["helium3", 2],
      ["superconductor", 2],
    ],
    makes: ["exotic", 1],
    seconds: 10,
  },
  containment: { uses: [["exotic", 1]], makes: ["stable_matter", 1], seconds: 6 },
  quantum_fab: {
    uses: [
      ["stable_matter", 2],
      ["superconductor", 2],
      ["quantum_cpu", 1],
    ],
    makes: ["quantum_core", 1],
    seconds: 12,
  },
};
export const heating = {
  deep_drill: 1.6,
  cryostat: 0.6,
  cooling_tower: 0,
  accelerator: 5,
  containment: 2.6,
  quantum_fab: 3.2,
};
export const efficiency = (temp: number) => (temp <= 60 ? 1 : Math.max(0.15, 1 - (temp - 60) * 0.022));
