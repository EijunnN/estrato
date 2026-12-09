import type { ItemBody } from "../data/items";

/** Overclocking: the Stratic Cores found out in the world (coreSites.ts). */
export const OVERCLOCK_ITEMS = {
  overclock_core: {
    name: "Núcleo Estrático",
    short: "Núcleo",
    description:
      "Cristal violeta con anillos de oro que flota en lugares extremos del mundo. Insertado en una máquina la acelera: uno al 150 %, dos al 200 % (consume más energía).",
    kind: "part",
    stackSize: 20,
    color: "#b77cff",
  },
} satisfies Record<string, ItemBody>;
