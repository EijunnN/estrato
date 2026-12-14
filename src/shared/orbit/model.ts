import type { ItemId } from "../data/items";
import type { Inventory } from "../net/protocol";
import { type Kind, minerals } from "./catalog";
export const FLIGHT = 28;
export interface Point {
  x: number;
  y: number;
  z: number;
}
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export function rocks(seed: number) {
  const ores = Object.keys(minerals) as ItemId[];
  return Array.from({ length: 15 }, (_, i) => {
    const a = i * 2.4 + (seed % 37),
      r = 58 + i * 6;
    return {
      x: Math.round(Math.sin(a) * r),
      z: Math.round(Math.cos(a) * r),
      y: Math.round(Math.sin(i + seed) * 17),
      radius: 5 + ((i * 7) % 9),
      ore: ores[i % 5]!,
      id: i,
    };
  });
}
export interface Piece {
  kind: Kind;
  x: number;
  z: number;
  rot: number;
  target: number;
  cycle: number;
  remote?: boolean;
}
export interface Pilot extends Point {
  /** "umbra" and "deep" belong to Proyecto Horizonte (shared/horizon): aboard its ship, and out at the deep base. */
  zone: "ground" | "seat" | "station" | "eva" | "umbra" | "deep";
  oxygen: number;
  energy: number;
  boots: boolean;
  seat: number;
}
export const pilot = (): Pilot => ({
  zone: "ground",
  x: 0,
  y: 0,
  z: 0,
  oxygen: 100,
  energy: 100,
  boots: false,
  seat: 0,
});
export interface Route {
  item: ItemId;
  down: boolean;
  store: number;
  priority: number;
}
export interface State {
  port?: Point & { pole: number };
  power: boolean;
  fuel: number;
  coolant: number;
  ship: boolean;
  up: boolean;
  time: number;
  stock: Inventory;
  hold: Inventory;
  pieces: Piece[];
  routes: Route[];
  supply?: number;
  freight?: Route & { left: number; qty: number };
  heat: number;
  kw: number;
  /** Energy the crown has sent the station's receivers and industry has not used yet (MJ; shared/horizon). */
  beam?: number;
  pin?: Point;
  plan: Piece[];
}
export const initial = (): State => ({
  power: false,
  fuel: 0,
  coolant: 0,
  ship: false,
  up: false,
  time: 0,
  stock: {},
  hold: {},
  pieces: [],
  routes: [],
  heat: 0,
  kw: 0,
  plan: [],
});
export const flightPosition = (s: State) => (s.time ? (s.up ? s.time : FLIGHT - s.time) : s.up ? FLIGHT : 0);
export interface Save {
  state: State;
  crew: [string, Pilot][];
}
export interface Member extends Pilot {
  id: number;
  name: string;
  hue: number;
}
export interface View {
  state: State;
  crew: Member[];
}
export type Command = {
  t: "orbit";
  op:
    | "port"
    | "ship"
    | "board"
    | "leave"
    | "escape"
    | "rig"
    | "supply"
    | "launch"
    | "recall"
    | "move"
    | "mine"
    | "build"
    | "remove"
    | "rescue"
    | "route"
    | "fuel"
    | "transfer"
    | "pin"
    | "copy"
    | "paste"
    | "boots";
  item?: ItemId;
  point?: Point;
  kind?: Kind;
  index?: number;
  rot?: number;
  down?: boolean;
  hold?: boolean;
};
export type Signal = { t: "orbital"; view: View } | { t: "crew"; crew: Member[] };
export function inside(x: number, z: number, pieces: Piece[]) {
  if (Math.max(Math.abs(x), Math.abs(z)) <= 15) return true;
  return pieces.some((p) => !p.remote && Math.abs(p.x - x) <= 3 && Math.abs(p.z - z) <= 3);
}
export function step(x: number, z: number, rot: number) {
  for (let i = 0; i < rot; i++) [x, z] = [-z, x];
  return { x, z };
}
