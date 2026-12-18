import type { MachineState } from "../../../shared/net/protocol";
import type { CylinderCollider } from "./Colliders";

function deckFrame(m: Pick<MachineState, "x" | "z" | "rot">, y: number) {
  const cos = Math.cos(m.rot);
  const sin = Math.sin(m.rot);
  const center = (x: number, z: number) => ({ x: m.x + x * cos + z * sin, z: m.z - x * sin + z * cos });
  const deck = y + 0.7;
  const rect = (x: number, z: number, hx: number, hz: number, h: number) => ({
    ...center(x, z),
    box: { hx, hz, cos, sin },
    radius: Math.hypot(hx, hz),
    bottom: deck,
    top: y + h,
  });
  return { rect, center, deck };
}

export function hydroColliders(m: Pick<MachineState, "x" | "z" | "rot">, y: number): CylinderCollider[] {
  const { rect } = deckFrame(m, y);
  const deck = (x: number, z: number, hx: number, hz: number) => ({
    ...rect(x, z, hx, hz, 0.7),
    bottom: y + 0.53,
    full: true,
    boarding: true,
  });
  return [
    { ...rect(0, 0, 3.62, 1.58, 6.45), bottom: y - 0.9 },
    deck(4.36, 0, 0.78, 1.65),
    rect(4.36, 0, 0.77, 1.09, 7.34),
    rect(-0.07, 3.04, 0.82, 0.39, 2.24),
    ...[-1, 1].flatMap((s) => [
      deck(0, s * 3, 5.33, 1.4),
      rect(-5.18, s * 2.9, 0.03, 1.22, 1.49),
      rect(-3.25, s * 1.72, 1.77, 0.03, 1.48),
      {
        ...deck(0, s * 4.74, 0.56, 0.4),
        ramp: { low: y + (s > 0 ? 0.7 : 0.06), high: y + (s > 0 ? 0.06 : 0.7), depth: 0.14 },
      },
      rect(0, s * 2.35, 1.73, 0.85, 3.97),
      rect(3.21, s * 2.31, 0.43, 0.55, 3.4),
      rect(4.34, s * 2.43, 0.74, 0.8, 2.56),
      ...[-1, 1].map((k) => rect(k * 2.89, s * 4.31, 2.18, 0.03, 1.5)),
    ]),
  ];
}

/** Dimensions in pump.py, relative to the waterline. The two short sides are open. */
export function pumpColliders(m: Pick<MachineState, "x" | "z" | "rot">, y: number): CylinderCollider[] {
  const { rect, center, deck } = deckFrame(m, y);
  return [
    { ...rect(0, 0, 1.8, 2.15, 0.7), bottom: y + 0.58, full: true, boarding: true },
    ...[-1, 1].flatMap((side) => [
      { ...rect(side * 1.5, 0, 0.45, 1.8, 0.5), bottom: y - 0.4 },
      rect(side * 1.72, 0, 0.03, 1.9, 1.7),
    ]),
    { ...center(0, -0.45), radius: 0.65, bottom: y - 2.3, top: y + 2.68 },
    { ...center(-1.2, -0.9), radius: 0.08, bottom: deck, top: y + 3.05 },
    rect(-1, 0.75, 0.8, 0.27, 2.16),
    rect(0, 1.1, 0.18, 1.05, 1.38),
    rect(0, 2.16, 0.3, 0.09, 1.5),
    { ...center(0, 0.9), radius: 0.22, bottom: y + 1.35, top: y + 1.59 },
  ];
}

export function boardingLadders(m: MachineState, y: number): CylinderCollider[] {
  const { rect } = deckFrame(m, y);
  const z = m.type === "pump2" ? 3 : m.type === "pump3" ? 5 : 10;
  const xs = m.type === "pump2" ? [-3.35, 3.35] : m.type === "pump3" ? [-5.35, 5.35] : m.type === "pump4" ? [0] : [];
  return xs.map((x) => ({
    ...rect(x, z + 0.34, 0.54, 0.56, 0.7),
    bottom: y + 0.53,
    full: true,
    boarding: true,
    ramp: { low: y + 0.7, high: y + 0.04, depth: 0.18 },
  }));
}
