import type { LocalWorlds } from "../local/LocalWorlds";
import { once } from "./assets";
export const localJoin = once(() => import("../local/playLocal"));
export const localWorlds = once(async () => {
  const [{ LocalWorlds }, { indexedDb }] = await Promise.all([
    import("../local/LocalWorlds"),
    import("../local/saveDb"),
    localJoin(),
  ]);
  return new LocalWorlds(indexedDb());
});
export const localPanel: Pick<LocalWorlds, "list" | "remove" | "exportJson" | "importJson"> = {
  list: async () => (await localWorlds()).list(),
  remove: async (room) => (await localWorlds()).remove(room),
  exportJson: async (room) => (await localWorlds()).exportJson(room),
  importJson: async (...args) => (await localWorlds()).importJson(...args),
};
