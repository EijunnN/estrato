import type { ItemPort, PipePort } from "../data/catalog/machineDef";
import type { FluidKind } from "./kinds";

/**
 * A pipe flange of a machine with several: fluid comes `in`, goes `out` or passes either way (`any`). Each flange is
 * its own circuit (a refinery takes crude on one and gives naphtha on another, never mixed) unless two share a `lane`:
 * a tank's four flanges are one body of fluid, a pipe crossing joins its flanges two by two.
 */
export interface FluidPort extends PipePort {
  flow: "in" | "out" | "any";
  lane?: number;
  /** What a flange with no recipe behind it takes: a generator's fuels, a refuelling post's. */
  accepts?: readonly FluidKind[];
}

/** Fluid passing inside a piece from one lane to another, one way only: a valve, a pressure pump, a distributor. */
export interface FluidLink {
  from: number;
  to: number;
  /** The most it lets through (L/s); left out: whatever the pipes carry. */
  cap?: number;
  /** A pressure pump lifts the fluid this far above itself (m) while it has power. */
  lift?: number;
  /** A distributor serves its outlets in this order: 0 first, the next only with what is left. */
  rank?: number;
}

const HALF = Math.PI / 2;
const spread = (n: number, i: number, gap: number) => (i - (n - 1) / 2) * gap;

/** Flanges along the -X side (in) and the +X side (out), 1.2 m up, `gap` apart, each its own circuit. */
export function sideFlanges(r: number, ins: number, outs: number, gap = 2.2): FluidPort[] {
  const port = (flow: "in" | "out", n: number, i: number): FluidPort => ({
    ...{ flow, x: flow === "in" ? -r : r, y: 1.2, z: spread(n, i, gap), yaw: flow === "in" ? -HALF : HALF },
  });
  return [
    ...Array.from({ length: ins }, (_, i) => port("in", ins, i)),
    ...Array.from({ length: outs }, (_, i) => port("out", outs, i)),
  ];
}

/** `n` flanges around a round body of radius `r`, all one body of fluid (a tank, a wellhead manifold). */
export function ringFlanges(r: number, n: number, flow: FluidPort["flow"] = "any", arc = 2 * Math.PI): FluidPort[] {
  return Array.from({ length: n }, (_, i) => {
    const yaw = arc === 2 * Math.PI ? (i * arc) / n : spread(n, i, arc / n);
    const round = (v: number) => Math.round(v * 1000) / 1000;
    return { flow, lane: 0, y: 1.2, yaw, x: round(r * Math.sin(yaw)), z: round(r * Math.cos(yaw)) };
  });
}

/** Belt mouths on the back (-Z, in) and the front (+Z, out) of a body `r` deep, 1.6 m apart. */
export function beltMouths(r: number, ins: number, outs: number): ItemPort[] {
  const mouth = (kind: "in" | "out", n: number, i: number): ItemPort => ({
    ...{ kind, x: spread(n, i, 1.6), y: 0.9, z: kind === "in" ? -r : r, yaw: kind === "in" ? Math.PI : 0 },
  });
  return [
    ...Array.from({ length: ins }, (_, i) => mouth("in", ins, i)),
    ...Array.from({ length: outs }, (_, i) => mouth("out", outs, i)),
  ];
}
