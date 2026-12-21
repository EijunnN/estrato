import { ITEMS } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { FLUIDS, isFluid } from "../../shared/fluids/kinds";
import type { Product, Step } from "../../shared/operator/chain";
export const nameOf = (p: Product) => (isFluid(p) ? FLUIDS[p].name : ITEMS[p].name);
export const unit = (p: Product) => (p === "turbine" ? "kW" : isFluid(p) ? "L/min" : "/min");
export const fmt = (n: number) => Number(n.toFixed(3));
export const kit = (s: Step) => (s.machine ? MACHINES[s.machine].item : isFluid(s.product) ? undefined : s.product);
