import { sourcesOf } from "../codex/sources";
import { ITEMS, type ItemId } from "../data/items";
import { MACHINE_FOR_ITEM, MACHINES, type MachineType } from "../data/machines";
import type { TechId } from "../data/tech";
import { type FluidKind, isFluid } from "../fluids/kinds";
import { limit } from "../hydraulics/lines";
import type { MachineState } from "../net/protocol";
import type { Kind } from "../orbit/catalog";
import { processOf } from "../petro/process";
import { PROCESSES } from "../petro/recipes";
import { BELT, beltSpeed } from "../rules/belts";
import { cycleOf } from "../rules/production";
import { orbital, orbitalMW } from "./orbital";
export type Product = ItemId | FluidKind;
type Use = [Product, number];
interface Route {
  tech?: TechId;
  module?: Kind;
  machine?: MachineType;
  rate: number;
  inputs: Use[];
  manual?: boolean;
  process?: string;
  secondary?: boolean;
}
const routes = new Map<Product, Route>();
function route(id: Product): Route {
  if (id === "turbine") {
    const m = MACHINES.turbine;
    return {
      machine: "turbine",
      rate: m.outputKW,
      inputs: [
        ["water", (60 * m.rate) / m.outputKW],
        ["coal", 60 / 1000 / m.fuelEfficiency / ITEMS.coal.fuelMJ!],
      ],
    };
  }
  if (isFluid(id)) {
    const machine = id === "water" ? "pump" : id === "gas" ? "gas_collector" : id === "crude" ? "oil_pump" : null;
    if (machine) return { machine, rate: MACHINES[machine].rate * 60, inputs: [] };
  }
  const space = orbital(id);
  if (space) return space;
  const sources = isFluid(id) ? [] : sourcesOf(id);
  const src =
    sources.find((s) => s.machineItem && !s.alt && !s.byproduct) ??
    sources.find((s) => s.machineItem && !s.alt) ??
    sources.find((s) => s.recipe);
  const plant = PROCESSES.find((p) =>
    isFluid(id)
      ? p.gives.some(([f]) => f === id) && p.machine !== "unpackager"
      : p.machine === src?.machineItem && p.makes.some(([k]) => k === id),
  );
  if (plant) {
    const out = [...plant.makes, ...plant.gives].find(([k]) => k === id)![1];
    return {
      machine: plant.machine,
      tech: plant.tech,
      rate: (60 * out) / plant.seconds,
      inputs: [...plant.uses, ...plant.fluids].map(([k, n]) => [k, n / out]),
      process: plant.id,
      secondary: plant.gives.length + plant.makes.length > 1,
    };
  }
  if (!src) return { rate: 0, inputs: [] };
  const inputs: Use[] = src.ingredients.map((i) => [i.item, i.count / src.count]);
  if (src.fluid) inputs.push([src.fluid.machineItem === "pump" ? "water" : "gas", src.fluid.litres / src.count]);
  return {
    machine: src.machineItem ? MACHINE_FOR_ITEM[src.machineItem] : undefined,
    rate: src.rate ?? 0,
    inputs,
    manual: !!src.recipe,
    tech: src.techId,
    secondary: src.byproduct,
  };
}
export function operation(id: Product) {
  if (!routes.has(id)) routes.set(id, route(id));
  return routes.get(id)!;
}
export interface Step extends Route {
  product: Product;
  need: number;
  units: number;
  kw: number;
  depth: number;
  lines: number;
  parents: Product[];
}
export function plan(id: Product, rate: number) {
  const rows = new Map<Product, Step>();
  const path = new Set<Product>();
  const load = new Map<string, number>();
  let loop = false;
  function add(product: Product, need: number, depth: number, parent?: Product) {
    if (path.has(product)) {
      loop = true;
      return;
    }
    const op = operation(product);
    let row = rows.get(product);
    if (!row) {
      row = { ...op, product, depth, need: 0, units: 0, kw: 0, lines: 0, parents: [] };
      rows.set(product, row);
    }
    if (parent && !row.parents.includes(parent)) row.parents.push(parent);
    row.need += need;
    row.depth = Math.max(row.depth, depth);
    // One distiller makes all its fractions in the same cycle. Only increase feed if
    // this output raises the required number of parallel cycles.
    if (op.process) {
      const prev = load.get(op.process) ?? 0;
      const next = Math.max(prev, row.need / op.rate);
      load.set(op.process, next);
      need = (next - prev) * op.rate;
    }
    path.add(product);
    for (const [input, n] of op.inputs) add(input, n * need, depth + 1, product);
    path.delete(product);
  }
  add(id, Number.isFinite(rate) ? Math.max(0.00001, Math.min(99999, rate)) : 1, 0);
  let kw = 0;
  const steps = [...rows.values()].sort((a, b) => a.depth - b.depth);
  const counted = new Set<string>();
  for (const s of steps) {
    s.units = (s.machine || s.module) && s.rate > 0 ? Math.ceil(s.need / s.rate - 1e-9) : 0;
    if (s.process) {
      const peak = load.get(s.process)!;
      if (counted.has(s.process) || s.need / s.rate < peak - 1e-9) s.units = 0;
      else counted.add(s.process);
    }
    s.kw = s.machine ? s.units * MACHINES[s.machine].drawKW : s.module ? s.units * orbitalMW * 1000 : 0;
    kw += s.kw;
    s.lines =
      s.product === "turbine" || s.module || !s.rate
        ? 0
        : Math.ceil(s.need / (60 * (isFluid(s.product) ? limit() : beltSpeed() / BELT.ITEM_SPACING)) - 1e-9);
  }
  return { steps, kw, loop };
}
export function matches(s: Step, m: MachineState) {
  if (m.type !== s.machine || !m.working || m.standby) return false;
  if (m.type === "extractor" || m.type === "excavator") return m.ore === s.product;
  if (s.process) return processOf(m)?.id === s.process;
  if (isFluid(s.product) || s.product === "turbine") return true;
  const cycle = cycleOf(m);
  return cycle?.makes[0] === s.product || cycle?.extra?.[0] === s.product;
}
