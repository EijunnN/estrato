import type { ItemBody } from "../items";

/** Advanced logistics (unlocked by research): the Mk2 belt, the filtering splitter and the belt lift. */
export const LOGISTICS_ITEMS = {
  rover: {
    name: "Rover 4×4",
    short: "Rover",
    description:
      "Colocar en el suelo para conducir y transportar hasta 600 uds. E para conducir, F para cargar y repostar.",
    kind: "part",
    stackSize: 1,
    color: "#5bd8ef",
  },
  belt3: {
    name: "Cinta Mk3",
    short: "Cinta Mk3",
    description: "Cobre reforzado · 360 uds/min",
    kind: "part",
    stackSize: 200,
    color: "#ff8838",
  },
  belt4: {
    name: "Cinta Mk4",
    short: "Cinta Mk4",
    description: "Tracción híbrida · 600 uds/min",
    kind: "part",
    stackSize: 200,
    color: "#36ff99",
  },
  belt5: {
    name: "Cinta Mk5",
    short: "Cinta Mk5",
    description: "Inducción lineal · 900 uds/min",
    kind: "part",
    stackSize: 200,
    color: "#ba73ff",
  },
  boxcar: {
    name: "Vagón Atlas",
    short: "Vagón Atlas",
    description: "Acoplar en estación para transportar 300 unidades extra.",
    kind: "part",
    stackSize: 2,
    color: "#34b5b4",
  },
  hauler: {
    name: "Camión Titán",
    short: "Camión Titán",
    description: "Conecta dos estaciones por carretera desde el panel de carga.",
    kind: "part",
    stackSize: 2,
    color: "#ff9824",
  },
  belt2: {
    name: "Cinta Mk2",
    short: "Cinta Mk2",
    description:
      "Tramo de 2 m de cinta de titanio: lleva los objetos al doble de velocidad (3 m/s). Con ella en la mano, clic sobre una cinta normal la mejora sin vaciarla.",
    kind: "part",
    stackSize: 200,
    color: "#6ce8ff",
  },
  smart_splitter: {
    name: "Divisor inteligente",
    short: "Div. intel.",
    description:
      "Divisor con una regla por salida: cualquier objeto, solo uno concreto, el excedente que las demás no aceptan, o cerrada.",
    kind: "machine",
    stackSize: 20,
    color: "#b894ff",
  },
  lift: {
    name: "Elevador de cinta",
    short: "Elevador",
    description:
      "Torre de 5,5 m que sube los objetos un piso (4 m) de su boca de abajo a la de arriba; se puede invertir para bajarlos.",
    kind: "machine",
    stackSize: 10,
    color: "#7fd6ff",
  },
} satisfies Record<string, ItemBody>;
