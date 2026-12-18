import type { ItemBody } from "../items";

/** Placeable machine kits (each places the machine of the same id, see machines.ts). */
export const KITS = {
  extractor: {
    name: "Extractor",
    short: "Extractor",
    description:
      "Perforadora automática. Se ancla sobre un yacimiento (ferrita, carbón, cobre, titanio o uranio) y extrae su mineral mientras tenga energía.",
    kind: "machine",
    stackSize: 10,
    color: "#ffb43a",
  },
  generator: {
    name: "Generador de combustión",
    short: "Generador",
    description: "Quema ramas, troncos o carbón y alimenta a las máquinas que conectes con cable.",
    kind: "machine",
    stackSize: 10,
    color: "#ff6a3a",
  },
  pole: {
    name: "Poste eléctrico",
    short: "Poste",
    description: "Mástil de ferrita con aisladores. Lleva la energía lejos tramo a tramo: hasta 4 cables por poste.",
    kind: "machine",
    stackSize: 50,
    color: "#7fd6ff",
  },
  smelter: {
    name: "Fundidora",
    short: "Fundidora",
    description: "Horno eléctrico. Funde mena de ferrita o de cobre en lingotes mientras su red tenga energía.",
    kind: "machine",
    stackSize: 10,
    color: "#ff8f4a",
  },
  storage2: {
    name: "Almacén industrial Mk2",
    short: "Industrial Mk2",
    description: "Guarda 2400 unidades. 2 entradas y 2 salidas con filtro y prioridad independientes.",
    kind: "machine",
    stackSize: 10,
    color: "#ffad21",
  },
  storage3: {
    name: "Almacén logístico Mk3",
    short: "Logístico Mk3",
    description: "Guarda 9600 unidades. 4 entradas y 4 salidas con filtro y prioridad independientes.",
    kind: "machine",
    stackSize: 10,
    color: "#30eaca",
  },
  storage4: {
    name: "Bóveda gravitacional Mk4",
    short: "Bóveda Mk4",
    description: "Guarda 38400 unidades. 6 entradas y 6 salidas con filtro y prioridad independientes.",
    kind: "machine",
    stackSize: 10,
    color: "#bd75ff",
  },
  storage: {
    name: "Almacén",
    short: "Almacén",
    description: "Contenedor blindado compartido: lo que guarda cualquiera lo puede retirar el resto del equipo.",
    kind: "machine",
    stackSize: 10,
    color: "#9fb8cc",
  },
  splitter: {
    name: "Divisor",
    short: "Divisor",
    description:
      "Reparte una cinta de entrada entre hasta 3 salidas, por turnos; salta las que están llenas o sin cinta.",
    kind: "machine",
    stackSize: 20,
    color: "#5fe6ff",
  },
  merger: {
    name: "Unificador",
    short: "Unificador",
    description: "Junta hasta 3 cintas de entrada en una sola salida, por turnos, sin dar prioridad a ninguna.",
    kind: "machine",
    stackSize: 20,
    color: "#ffb347",
  },
  assembler: {
    name: "Ensamblador",
    short: "Ensamblador",
    description:
      "Taller eléctrico de 2 entradas: elige una receta y une dos ingredientes en una pieza (vigas, circuitos).",
    kind: "machine",
    stackSize: 10,
    color: "#6ec8ff",
  },
  pump: {
    name: "Bomba de agua",
    short: "Bomba",
    description:
      "Plataforma flotante: se coloca en un lago o en el mar y, con energía, bombea 120 L/min por su tubería.",
    kind: "machine",
    stackSize: 10,
    color: "#38b6ff",
  },
  turbine: {
    name: "Turbina de vapor",
    short: "Turbina",
    description:
      "Caldera y turbina de 720 kW: quema ramas, troncos o carbón con el doble de eficiencia que un generador (la mitad de combustible por kWh) y necesita agua (60 L/min a plena carga) de una bomba.",
    kind: "machine",
    stackSize: 10,
    color: "#dce8f5",
  },
  nexus: {
    name: "Nexo de investigación",
    short: "Nexo",
    description:
      "Terminal científica del equipo: entrega aquí, a mano o por cinta, los materiales de la investigación activa de la sala.",
    kind: "machine",
    stackSize: 10,
    color: "#b48cff",
  },
} satisfies Record<string, ItemBody>;
