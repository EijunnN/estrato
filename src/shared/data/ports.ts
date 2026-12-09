import { MACHINES, type MachineType } from "./machines";

/**
 * How players read a machine's belt mouths: "ENTRADA" / "SALIDA", numbered when
 * the machine has several of a kind ("SALIDA 2"), the side each is on, and a
 * one-line summary ("1 entrada · 3 salidas").
 */

/** "ENTRADA", "SALIDA", or "SALIDA 2" when there are several outputs (numbered in port order). */
export function portName(type: MachineType, index: number): string {
  const ports = MACHINES[type].ports;
  const kind = ports[index]?.kind ?? "in";
  const same = ports.filter((p) => p.kind === kind);
  const name = kind === "in" ? "ENTRADA" : "SALIDA";
  return same.length > 1 ? `${name} ${ports.slice(0, index).filter((p) => p.kind === kind).length + 1}` : name;
}

/**
 * The side a port is on, as the machine faces (its front is +Z, so +X is its
 * left); "derecha, delante" when another port shares that side.
 */
export function portSide(type: MachineType, index: number): string {
  const ports = MACHINES[type].ports;
  const port = ports[index];
  if (!port) return "";
  const k = Math.round(port.yaw / (Math.PI / 2));
  const side = k === 0 ? "frente" : k === 1 ? "izquierda" : k === -1 ? "derecha" : "atrás";
  if (ports.filter((p) => p.yaw === port.yaw).length < 2) return side;
  return Math.abs(k) === 1 ? `${side}, ${port.z > 0 ? "delante" : "detrás"}` : side;
}

/** "1 entrada · 3 salidas". */
export function portSummary(type: MachineType): string {
  const n = (kind: "in" | "out") => MACHINES[type].ports.filter((p) => p.kind === kind).length;
  const word = (count: number, one: string) => `${count} ${one}${count === 1 ? "" : "s"}`;
  return `${word(n("in"), "entrada")} · ${word(n("out"), "salida")}`;
}
