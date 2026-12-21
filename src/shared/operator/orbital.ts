import { entries, type Kind, processes } from "../orbit/catalog";
import type { Product } from "./chain";

export const orbitalSeconds = 8;
export const orbitalMW = 2;
export function orbital(id: Product) {
  for (const k of Object.keys(processes) as Kind[]) {
    const bill = processes[k]?.find(([item]) => item === id)?.[1];
    if (bill) return { module: k, rate: 60 / orbitalSeconds, inputs: entries(bill) };
  }
}
