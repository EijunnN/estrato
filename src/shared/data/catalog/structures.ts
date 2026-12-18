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
  belt_wall: {
    name: "Muro pasacintas",
    short: "Pasacintas",
    description: "Dos vanos blindados a 0,9 m para cintas. Los centros quedan a 2 m de cada lado del eje.",
    kind: "structure",
    stackSize: 100,
    color: "#e9b340",
  },
  pipe_wall: {
    name: "Muro pasatuberías",
    short: "Pasatubos",
    description: "Dos bridas a 1,2 m para llevar agua o gas al interior de la nave.",
    kind: "structure",
    stackSize: 100,
    color: "#5bcde4",
  },
  roof: {
    name: "Techo industrial",
    short: "Techo",
    description: "Cubierta transitable de 8 × 8 m con cerchas y dos tiras luminosas sin cableado.",
    kind: "structure",
    stackSize: 100,
    color: "#92a6b0",
  },
  skylight_roof: {
    name: "Techo con tragaluz",
    short: "Tragaluz",
    description: "Techo de 8 × 8 m con un panel central de cristal transitable para ver el cielo.",
    kind: "structure",
    stackSize: 100,
    color: "#82e1ea",
  },
  stairs: {
    name: "Escalera industrial",
    short: "Escalera",
    description: "Tramo de 3 × 8 m con barandillas. Desde un borde libre, usa AvPág para bajar 4 m o RePág para subir.",
    kind: "structure",
    stackSize: 100,
    color: "#eac071",
  },
  pillar: {
    name: "Columna estructural",
    short: "Columna",
    description: "Columna de acero de 4 m. Encaja en esquinas y centros de borde y admite otra columna encima.",
    kind: "structure",
    stackSize: 100,
    color: "#98c5ce",
  },
  grav_foundation: {
    name: "Cimiento antigravitacional",
    short: "Cimiento AG",
    description:
      "Losa de 8 × 8 m que flota: sola queda a 12 m del suelo, junto a otra losa sigue su nivel. Admite máquinas, cintas, tuberías y muros. La sostiene un anclaje gravitacional con energía a 48 m.",
    kind: "structure",
    stackSize: 100,
    color: "#a98bff",
  },
  energy_rail: {
    name: "Baranda energética",
    short: "Baranda",
    description: "Barrera de energía de 8 m y 1,1 m de alto para el borde de una losa: no deja caer a nadie al vacío.",
    kind: "structure",
    stackSize: 100,
    color: "#7fe9ff",
  },
} satisfies Record<string, ItemBody>;

const ARCHITECTURE = "architecture" as const;
/** Every piece is made by hand, after Arquitectura industrial: cheap, so a whole hall is a matter of ingots. */
export const STRUCTURE_RECIPES: Recipe[] = (
  [
    ["foundation", { ferrite_ingot: 4 }],
    ["ramp", { ferrite_ingot: 4 }],
    ["wall", { ferrite_ingot: 3 }],
    ["door_wall", { ferrite_ingot: 3 }],
    ["window_wall", { ferrite_ingot: 3, copper_ingot: 1 }],
    ["walkway", { ferrite_ingot: 2 }],
    ["belt_wall", { ferrite_ingot: 3, steel_beam: 1 }, 2],
    ["pipe_wall", { ferrite_ingot: 3, copper_ingot: 1 }, 2],
    ["roof", { ferrite_ingot: 3, steel_beam: 1 }, 2],
    ["skylight_roof", { ferrite_ingot: 2, steel_beam: 2 }, 2.5],
    ["stairs", { ferrite_ingot: 4, steel_beam: 1 }, 2],
    ["pillar", { ferrite_ingot: 2, steel_beam: 1 }, 1.5],
    ["grav_foundation", { steel_beam: 4, grav_coil: 1 }, 2, "gravity"],
    ["energy_rail", { steel_beam: 1, superconductor: 1 }, 1.5, "gravity"],
  ] as const
).map(([id, inputs, seconds = 1.5, tech = ARCHITECTURE]) => ({
  id,
  tech,
  category: "building",
  output: id,
  count: 1,
  inputs,
  seconds,
}));
