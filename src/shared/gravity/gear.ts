import type { ItemBody } from "../data/items";
import type { Recipe } from "../data/recipes";

/** G6 things a player carries or lays rather than places as a machine: the vehicle, the harness, the conduit. */
export const GRAVITY_GEAR = {
  hover: {
    name: "Hover Explorer",
    short: "Hover",
    description:
      "Vehículo antigravitacional: flota sobre tierra y agua. E para pilotar, F para el maletero. Se recarga en una estación.",
    kind: "part",
    stackSize: 1,
    color: "#9fb6ff",
  },
  hoverpack: {
    name: "Arnés gravitacional",
    short: "Arnés G",
    description:
      "Equipado, ESPACIO dos veces para flotar: sube con ESPACIO, baja con C. Toma energía de una red eléctrica cercana; lejos de ella solo queda la reserva para aterrizar.",
    kind: "gear",
    slot: "back",
    stackSize: 1,
    color: "#c9a6ff",
  },
  grav_conduit: {
    name: "Conducto gravitacional",
    short: "Conducto G",
    description:
      "Tramo de 2 m de conducto: los objetos viajan suspendidos a 6 m/s, cuatro veces una cinta. Con él en la mano, clic sobre una cinta la mejora.",
    kind: "part",
    stackSize: 200,
    color: "#8fa8ff",
  },
} satisfies Record<string, ItemBody>;

const tech = "gravity" as const;
export const GEAR_RECIPES: Recipe[] = [
  {
    ...{ id: "hover", output: "hover", category: "logistics", tech, count: 1, seconds: 14 },
    inputs: { heavy_frame: 12, antigrav_core: 4, field_stabilizer: 4, quantum_cpu: 6 },
  },
  {
    ...{ id: "hoverpack", output: "hoverpack", category: "gear", tech, count: 1, seconds: 8 },
    inputs: { antigrav_core: 1, grav_coil: 2, power_cell: 4 },
  },
  {
    ...{ id: "grav_conduit", output: "grav_conduit", category: "logistics", tech, count: 4, seconds: 2 },
    inputs: { belt2: 4, grav_coil: 1 },
  },
];
