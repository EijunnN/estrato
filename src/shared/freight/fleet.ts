import type { ItemId } from "../data/items";
import type { Inventory } from "../net/protocol";

export const orders = [
  "record",
  "airlift",
  "dig",
  "recover",
  "tankTruck",
  "schedule",
  "interval",
  "boost",
  "pauseFleet",
] as const;
export type Order = (typeof orders)[number];
export type Point = { x: number; z: number };
export const units = {
  record: { name: "TITAN X", speed: 10, capacity: 180, range: 960, bill: [["hauler", 1]] },
  airlift: {
    name: "CONDOR",
    speed: 38,
    capacity: 480,
    range: 1800,
    bill: [
      ["drone", 4],
      ["heavy_frame", 6],
      ["motor", 8],
    ],
  },
  dig: {
    name: "MOLE",
    speed: 14,
    capacity: 90,
    range: 240,
    bill: [
      ["hauler", 1],
      ["extractor", 1],
      ["drone", 2],
    ],
  },
} satisfies Record<string, { name: string; speed: number; capacity: number; range: number; bill: [ItemId, number][] }>;
export type Service = {
  kind: keyof typeof units;
  target: number;
  path: Point[];
  length: number;
  progress: number;
  returning: boolean;
  cargo: Inventory;
  delivered: number;
  boost?: boolean;
  paused?: boolean;
  delay: number;
  charge?: number;
};
export function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}
export function pathLength(path: Point[]) {
  return path.reduce((s, p, i) => (i ? s + distance(path[i - 1]!, p) : 0), 0);
}
export function sample(path: Point[], s: number) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!,
      b = path[i]!,
      len = distance(a, b);
    if (s <= len || i === path.length - 1) {
      const f = Math.min(1, Math.max(0, s / (len || 1)));
      return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
    }
    s -= len;
  }
  throw new Error("Missing endpoints");
}
export function speed(s: Service) {
  return units[s.kind].speed * (s.boost ? 1.7 : 1);
}
export const fraction = (s: Service) => (s.returning ? 1 - s.progress : s.progress);
