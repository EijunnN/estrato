import { MACHINES } from "../data/machines";
import type { MachineState, PipeState } from "../net/protocol";
export const GRADES = [1, 2, 3, 4] as const;
export type Grade = (typeof GRADES)[number];
const items = { 1: "pipe", 2: "pipe2", 3: "pipe3", 4: "pipe4" } as const;
const radii = { 1: 0.21, 2: 0.29, 3: 0.39, 4: 0.55 };
export const grade = (g: unknown): Grade => GRADES.find((n) => n === g) ?? 1;
export const pipeItem = (g?: Grade) => items[grade(g)];
export const gradeOf = (id: string) => GRADES.find((n) => items[n] === id) ?? 1;
export const isPipeItem = (id: string) => items[gradeOf(id)] === id;
export const pipeRadius = (g?: Grade) => radii[grade(g)];
export const limit = (g?: Grade) => 5 * 2 ** (grade(g) - 1);
export type Slots = { aSlot?: number; bSlot?: number };
type End = Pick<MachineState, "id" | "x" | "z" | "rot" | "type">;
export function outlets(type: End["type"]) {
  const port = MACHINES[type].pipePort;
  if (!port) return [];
  const flanges = MACHINES[type].fluidPorts;
  if (flanges) return flanges;
  if (type === "pump4")
    return Array.from({ length: 6 }, (_, i) => {
      const yaw = (i - 2.5) * 0.39;
      return { ...port, yaw, x: port.z * Math.sin(yaw), z: port.z * Math.cos(yaw) };
    });
  const xs =
    type === "pump2"
      ? [-0.47, 0.47]
      : type === "pump3"
        ? [-1.65, -0.55, 0.55, 1.65]
        : type === "thermal"
          ? [5.4, 6.7]
          : null;
  return xs ? xs.map((x) => ({ ...port, x })) : [port];
}
export function slotTaken(id: number, slot: number, list: readonly PipeState[]) {
  return list.some((p) => (p.a === id && (p.aSlot ?? 0) === slot) || (p.b === id && (p.bSlot ?? 0) === slot));
}
export function available(m: End, slot: number | undefined, list: readonly PipeState[]) {
  if (slot === undefined) return true;
  const count = outlets(m.type).length;
  return count > 1 && Number.isInteger(slot) && slot >= 0 && slot < count && !slotTaken(m.id, slot, list);
}
export function freeSlot(m: End, b: Pick<End, "x" | "z">, list: readonly PipeState[]) {
  const ports = outlets(m.type);
  if (ports.length <= 1) return undefined;

  const x = b.x - m.x,
    z = b.z - m.z,
    c = Math.cos(m.rot),
    s = Math.sin(m.rot);
  let best = Infinity,
    index = 0;
  ports.forEach((p, i) => {
    const distance = Math.hypot(x * c - z * s - p.x, x * s + z * c - p.z);
    if (!slotTaken(m.id, i, list) && distance < best) {
      best = distance;
      index = i;
    }
  });
  return index;
}
