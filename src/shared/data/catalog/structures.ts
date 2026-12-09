import type { ItemBody } from "../items";

/** Building pieces: snapped on an 8 m grid to raise flat floors, ramps between floors and walls (structures.ts). */
export const STRUCTURE_ITEMS = {
  foundation: {
    name: "Cimiento 8×8",
    short: "Cimiento",
    description:
      "Losa industrial de 8 × 8 m y 1 m de espesor, con zapatas de 3 m que salvan la pendiente. Las máquinas, cintas y tuberías se construyen encima.",
    kind: "structure",
    stackSize: 100,
    color: "#9aa3ad",
  },
  ramp: {
    name: "Rampa 8×8",
    short: "Rampa",
    description: "Rampa de 8 × 8 m que sube 2 m (14°) con bandas antideslizantes: dos seguidas suben un piso entero.",
    kind: "structure",
    stackSize: 100,
    color: "#c9b27a",
  },
  wall: {
    name: "Muro 8×4",
    short: "Muro",
    description:
      "Muro acanalado de 8 m de ancho y 4 m de alto con marco de acero. Cierra naves y sostiene el piso de arriba.",
    kind: "structure",
    stackSize: 100,
    color: "#7f8a96",
  },
} satisfies Record<string, ItemBody>;
