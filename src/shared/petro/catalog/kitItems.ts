import type { ItemBody } from "../../data/items";
import { PETRO_NAMES } from "../machines";
import type { PetroType } from "../types";

/** [short, description, color]: each machine kit of G11 (its name is the machine's, petro/machines.ts). */
const KITS: Record<PetroType, [short: string, description: string, color: string]> = {
  oil_pump: [
    "Balancín",
    "Balancín sobre un yacimiento en tierra (V): 120 L/min de crudo a pureza normal con 90 kW.",
    "#e0a030",
  ],
  oil_derrick: [
    "Perforadora",
    "Torre de celosía sobre un yacimiento en tierra: 480 L/min de crudo con 320 kW y dos salidas.",
    "#ffb524",
  ],
  oil_platform: [
    "Plataforma",
    "Megaplataforma sobre un yacimiento marino: 1.200 L/min de crudo con 750 kW y cuatro salidas.",
    "#ff8229",
  ],
  distiller: [
    "Destilación",
    "Separa el crudo en nafta, fuelóleo y gas a la vez, cada uno por su boca. Se detiene si una salida se llena. Escaleras verticales: Espacio para subir, C para bajar.",
    "#d9e2ea",
  ],
  cracker: ["Craqueo", "Rompe el fuelóleo con agua en nafta y gas. Deja agua residual.", "#ff6a3d"],
  fuel_refinery: [
    "Ref. comb.",
    "Refina nafta en combustible, o combustible e hidrógeno en turbocombustible.",
    "#ff9d2e",
  ],
  polymer_plant: ["Polímeros", "Plástico, caucho, fibra de carbono y resina a partir de nafta y gas.", "#7fe0ff"],
  chem_plant: ["Química", "Ácido sulfúrico, lubricante, catalizadores y rodamientos.", "#b6ff5a"],
  electrolyzer: [
    "Electrolizador",
    "Separa agua en hidrógeno y oxígeno con 900 kW: nunca devuelve más energía de la que gasta.",
    "#8fd3ff",
  ],
  treatment: [
    "Tratamiento",
    "Limpia el agua residual: devuelve agua y recupera azufre con filtros químicos.",
    "#8fbf6a",
  ],
  packager: [
    "Envasadora",
    "Llena contenedores de 50 L con el fluido de su tubería para cintas, drones y trenes.",
    "#c9d2dc",
  ],
  unpackager: ["Desenvasadora", "Vacía contenedores y barriles a su tubería y devuelve el envase vacío.", "#aab7c4"],
  fuel_gen: [
    "Gen. comb.",
    "3,6 MW quemando fuelóleo, nafta, combustible o turbocombustible por tubería, según la demanda.",
    "#ff7a2e",
  ],
  gas_turbine: ["Turbina gas", "6 MW quemando gas o hidrógeno por tubería.", "#a0ff2e"],
  combined: [
    "Ciclo comb.",
    "12 MW: quema combustible o gas y recupera el calor con vapor. Necesita 300 L/min de agua.",
    "#ffd24a",
  ],
  tank2: ["Depósito", "12.000 L de un fluido, cuatro tomas. Puedes fijar el fluido y sus alarmas.", "#7fd0ff"],
  tank3: ["Gran depósito", "60.000 L de un fluido, cuatro tomas y escalera helicoidal.", "#6fb6ff"],
  tank4: [
    "Terminal PQ",
    "240.000 L de un fluido y seis tomas: el parque de almacenamiento de una refinería.",
    "#5a9bff",
  ],
  booster: ["Presión I", "Eleva el fluido 24 m sobre sí misma y deja pasar 1.200 L/min. 60 kW.", "#ffb347"],
  booster2: ["Presión II", "Eleva el fluido 60 m sobre sí misma y deja pasar 2.400 L/min. 180 kW.", "#ff8a2a"],
  check_valve: ["Antirretorno", "El fluido pasa de su entrada a su salida y nunca vuelve.", "#d94a4a"],
  flow_valve: ["Reguladora", "Limita el caudal que pasa a la cifra que le marques.", "#e6c229"],
  fluid_splitter: ["Distribuidor", "Reparte una línea en tres por prioridad: frente, izquierda y derecha.", "#5ad1c4"],
  pipe_cross: ["Cruce", "Dos líneas se cruzan sin mezclarse.", "#9aa7b3"],
  flow_meter: ["Medidor", "Muestra el caudal real y el fluido que pasa por su línea.", "#4fe0ff"],
  pipe_rack: ["Soporte ×3", "Tres líneas independientes, una sobre otra, en un solo poste.", "#8c98a4"],
  fluid_dock: [
    "Est. líquidos",
    "Junto a una estación de tren: carga o descarga los vagones cisterna de sus trenes.",
    "#ffb347",
  ],
  fuel_station: [
    "Repostaje",
    "Llena el depósito del Rover que se detiene a su lado con combustible de su tubería.",
    "#ff7a2e",
  ],
};

/** Kits are named after their machine (the table that owns the name is petro/machines.ts). */
export const PETRO_KITS = Object.fromEntries(
  Object.entries(KITS).map(([id, [short, description, color]]) => [
    id,
    {
      name: PETRO_NAMES[id as PetroType],
      short,
      description,
      color,
      kind: "machine",
      stackSize: 10,
    } satisfies ItemBody,
  ]),
) as Record<PetroType, ItemBody>;
