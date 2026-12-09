import type { ItemBody } from "../items";
import type { Recipe } from "../recipes";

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
  door_wall: {
    name: "Muro con puerta",
    short: "Puerta",
    description: "Muro de 8 × 4 m con un vano central de 2,8 × 3 m por el que se pasa andando: la entrada de la nave.",
    kind: "structure",
    stackSize: 100,
    color: "#8f9aa6",
  },
  window_wall: {
    name: "Muro acristalado",
    short: "Ventanal",
    description:
      "Muro de 8 × 4 m con un gran ventanal enmarcado de cristal tintado cian: se ve la nave iluminada desde fuera.",
    kind: "structure",
    stackSize: 100,
    color: "#7fd6ea",
  },
  walkway: {
    name: "Pasarela",
    short: "Pasarela",
    description:
      "Pasarela peatonal de 8 × 2,5 m con barandillas: va junto a cimientos y rampas, encima de muros o tras otra pasarela, para cruzar por encima de cintas y máquinas.",
    kind: "structure",
    stackSize: 100,
    color: "#e0a54a",
  },
} satisfies Record<string, ItemBody>;

/** Every piece is made by hand, after Arquitectura industrial: cheap, so a whole hall is a matter of ingots. */
export const STRUCTURE_RECIPES: Recipe[] = (
  [
    ["foundation", { ferrite_ingot: 4 }],
    ["ramp", { ferrite_ingot: 4 }],
    ["wall", { ferrite_ingot: 3 }],
    ["door_wall", { ferrite_ingot: 3 }],
    ["window_wall", { ferrite_ingot: 3, copper_ingot: 1 }],
    ["walkway", { ferrite_ingot: 2 }],
  ] as const
).map(([id, inputs]) => ({
  id,
  tech: "architecture",
  category: "building",
  output: id,
  count: 1,
  inputs,
  seconds: 1.5,
}));
