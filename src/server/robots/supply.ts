import type { ItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import type { Inventory, MachineState } from "../../shared/net/protocol";
import { storagesOf, towerCluster } from "../../shared/robots/robots";
import { isStore } from "../../shared/storage/types";
import type { MachineSim } from "../machines/MachineSim";

const entries = (inv: Inventory) => (Object.entries(inv) as [ItemId, number][]).filter(([, n]) => n > 0);
const units = (inv: Inventory) => entries(inv).reduce((n, [, k]) => n + k, 0);

/** Everything a list of storages holds, together. */
export function stock(storages: MachineState[]): Inventory {
  const out: Inventory = {};
  for (const s of storages) for (const [item, n] of entries(s.items)) out[item] = (out[item] ?? 0) + n;
  return out;
}

/** Add `from` to `into`. */
export function addInto(into: Inventory, from: Inventory): Inventory {
  for (const [item, n] of entries(from)) into[item] = (into[item] ?? 0) + n;
  return into;
}

/** Take `cost` out of the storages, nearest first: all of it (true) or nothing. `touch` gets each storage changed. */
export function takeFrom(storages: MachineState[], cost: Inventory, touch: (id: number) => void): boolean {
  const have = stock(storages);
  if (entries(cost).some(([item, n]) => (have[item] ?? 0) < n)) return false;
  for (const [item, need] of entries(cost)) {
    let left = need;
    for (const s of storages) {
      const n = Math.min(left, s.items[item] ?? 0);
      if (n <= 0) continue;
      s.items[item] = (s.items[item] ?? 0) - n;
      if (!s.items[item]) delete s.items[item];
      touch(s.id);
      left -= n;
      if (left <= 0) break;
    }
  }
  return true;
}

/** Put `inv` into the storages as far as they have room; returns what did not fit. */
export function putInto(storages: MachineState[], inv: Inventory, touch: (id: number) => void): Inventory {
  const left: Inventory = {};
  for (const [item, count] of entries(inv)) {
    let n = count;
    for (const s of storages) {
      const fit = Math.min(n, MACHINES[s.type].capacity - units(s.items));
      if (fit <= 0) continue;
      s.items[item] = (s.items[item] ?? 0) + fit;
      touch(s.id);
      n -= fit;
      if (n <= 0) break;
    }
    if (n > 0) left[item] = n;
  }
  return left;
}

/** `a` minus `b`, item by item (never below zero). */
export function minus(a: Inventory, b: Inventory): Inventory {
  for (const [item, n] of entries(b)) {
    a[item] = Math.max(0, (a[item] ?? 0) - n);
    if (!a[item]) delete a[item];
  }
  return a;
}

/** The storages a tower's bots reach: those in the zones of its cluster, nearest to it first. */
export const zoneStorages = (all: ReadonlyMap<number, MachineState>, tower: MachineState) =>
  storagesOf(all.values(), towerCluster(all.values(), tower), tower);

/** Put `inv` away for tower `towerId`: into the storages of its zone, the rest into its own buffer. */
export function zoneStore(sim: MachineSim, towerId: number, inv: Inventory) {
  const tower = sim.all.get(towerId);
  const pool = tower ? zoneStorages(sim.all, tower) : [...sim.all.values()].filter((m) => isStore(m.type));
  const left = putInto(pool, inv, (id) => sim.touch(id));
  if (!tower || !Object.keys(left).length) return;
  addInto(tower.items, left);
  sim.touch(tower.id);
}
