import type { ItemId } from "../data/items";
export const lanes = { storage: 1, storage2: 2, storage3: 4, storage4: 6 } as const;
export type Store = keyof typeof lanes;
export const isStore = (type: unknown): type is Store => typeof type === "string" && Object.hasOwn(lanes, type);
export type Outlet = { item: ItemId | "any" | "none"; priority: boolean };
export const defaults = (type: Store): Outlet[] =>
  Array.from({ length: lanes[type] }, () => ({ item: "any", priority: false }));
