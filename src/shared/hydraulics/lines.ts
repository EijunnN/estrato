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
export function freeSlot(m: End, b: Pick<End, "x" | "z">, list: readonly PipeState[]) {
  const ports = outlets(m.type);
  if (ports.length <= 1) return undefined;
  const taken = new Set(list.map((p) => (p.a === m.id ? p.aSlot : p.b === m.id ? p.bSlot : undefined)));
  const x = b.x - m.x,
    z = b.z - m.z,
    c = Math.cos(m.rot),
    s = Math.sin(m.rot);
  let best = Infinity,
    index = 0;
  ports.forEach((p, i) => {
    const distance = Math.hypot(x * c - z * s - p.x, x * s + z * c - p.z);
    if (!taken.has(i) && distance < best) {
      best = distance;
      index = i;
    }
  });
  return index;
}
