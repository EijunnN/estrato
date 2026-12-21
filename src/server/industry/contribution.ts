import type { Contract } from "../../shared/industry/contracts";
import type { MachineState } from "../../shared/net/protocol";
import { operation, type Product } from "../../shared/operator/chain";
import { processOf } from "../../shared/petro/process";
import { isWell } from "../../shared/petro/types";
import { cycleOf } from "../../shared/rules/production";

// Only expand once per order. A running alternate recipe for an eligible output counts too.
export function contributor(c: Contract) {
  const products = new Set<Product>();
  function visit(p: Product) {
    if (products.has(p)) return;
    products.add(p);
    for (const [id] of operation(p).inputs) visit(id);
  }
  for (const id of Object.keys({ ...c.rate, ...c.wet, ...c.cargo, ...c.orbit })) visit(id as Product);
  const cache = new Map<string, boolean>();
  return (m: MachineState) => {
    if (isWell(m.type)) return !!c.wet?.crude;
    const key = `${m.type}/${m.recipe ?? ""}`;
    const hit = cache.get(key);
    if (hit !== undefined) return hit;
    const cycle = cycleOf(m),
      plant = processOf(m);
    const result = !!(
      (cycle && (products.has(cycle.makes[0]) || (cycle.extra && products.has(cycle.extra[0])))) ||
      (plant && (plant.makes.some(([k]) => products.has(k)) || plant.gives.some(([k]) => products.has(k))))
    );
    cache.set(key, result);
    return result;
  };
}
