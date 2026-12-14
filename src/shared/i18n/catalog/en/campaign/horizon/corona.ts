import type { Fault, Part } from "../../../../../horizon/corona";

export const EN_PARTS: Record<Part, { name: string }> = {
  spine: { name: "Service Spine and Anchor" },
  arc: { name: "Collector Arc" },
  lens: { name: "Confinement Lens" },
  radiator: { name: "Radiator" },
  converter: { name: "Converter" },
  transmitter: { name: "Transmitter" },
};
export const EN_FAULTS: Record<Fault, string> = {
  thermal: "Thermal shutdown: heat exceeded the limit. Restore cooling and restart below 60 %.",
  unstable: "Desynchronized: the sector lost stability. Add anchors at the base or wait for the distortion to drop.",
  starved: "Out of reserve: the flow did not cover the auxiliaries and the accumulator ran dry. Charge it and restart.",
};
