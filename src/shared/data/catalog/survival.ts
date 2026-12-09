import type { ItemBody } from "../items";

/** Titanium (only in toxic zones) and the suit gear that lets a player go there. */
export const SURVIVAL = {
  titanium_ore: {
    name: "Mena de Titanio",
    short: "Titanio",
    description: "Roca plateada con brillo violeta. Solo aflora en las zonas tóxicas: ve con respirador.",
    kind: "resource",
    stackSize: 100,
    color: "#b8a8ff",
  },
  titanium_ingot: {
    name: "Lingote de Titanio",
    short: "Ling. Titanio",
    description: "Titanio fundido: ligero, durísimo y frío al tacto. Para la industria avanzada.",
    kind: "part",
    stackSize: 100,
    color: "#d4d8f0",
  },
  respirator: {
    name: "Respirador R-7",
    short: "Respirador",
    description:
      "Máscara con doble cartucho filtrante. Equipada en el rostro, protege por completo en atmósfera tóxica.",
    kind: "gear",
    slot: "face",
    stackSize: 1,
    color: "#6dffb0",
  },
} satisfies Record<string, ItemBody>;
