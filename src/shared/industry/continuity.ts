import type { MachineState } from "../net/protocol";
import type { Contract } from "./contracts";
import type { Progress } from "./state";

export const specialities = ["logic_sensor", "transformer", "roboport", "combined"] as const;
export type Specialty = (typeof specialities)[number];
export function challenge(base: Contract, n: number): Contract {
  const specialty = specialities[(n - 1) % 4];
  const wave = Math.min(6, Math.floor((n - 1) / 4));
  const extra = wave * 2;
  const order = { ...base, specialty, machines: 64 + 4 * wave, minutes: 6, rate: { ...base.rate } };
  switch (specialty) {
    case "logic_sensor":
      order.rate.circuit = 90 + extra * 3;
      order.rate.quantum_cpu = 14 + extra;
      break;
    case "transformer":
      order.rate.steel_beam = 150 + extra * 5;
      order.rail = 2100 + wave * 180;
      order.road = 540;
      break;
    case "roboport":
      order.rate.motor = 30 + extra;
      order.drone = 720 + wave * 60;
      break;
    case "combined":
      order.rate.polymer = 60 + extra * 2;
      order.burnKW = 3000 + wave * 300;
      order.clean = true;
      break;
  }
  return order;
}
export function serviceOnline(m: MachineState, kind: Specialty) {
  if (m.type !== kind || m.standby) return false;
  return kind === "logic_sensor" ? !!m.logic && !!m.signal : m.working && m.powered;
}
export function receiptCap(p: Pick<Progress, "integrated" | "opened" | "certified" | "streak">, total: number) {
  return p.integrated && !p.opened && !p.certified && !p.streak ? Math.floor(total * 0.75) : total;
}
