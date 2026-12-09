import type { TechId } from "../../../shared/data/tech";

/** Which animated schematic a guide plays (guideAnim.ts). */
export type GuideAnim =
  | "power"
  | "belts"
  | "routers"
  | "floors"
  | "steam"
  | "gas"
  | "solar"
  | "zipline"
  | "drones"
  | "trains"
  | "orbital";

export interface Guide {
  anim: GuideAnim;
  title: string;
  /** Phase and system, e.g. "FASE 1 · ENERGÍA". */
  tag: string;
  /** Unlocking it marks the guide NUEVA until it is read (none: known from the start). */
  tech?: TechId;
  /** Function, how to set it up, why it matters. */
  what: string;
  how: string;
  why: string;
}

/** The GUÍA page's 11 tactical guides, in the order a colony meets them. */
export const GUIDES: readonly Guide[] = [
  {
    anim: "power",
    title: "Extracción y Red Eléctrica",
    tag: "FASE 1 · ENERGÍA",
    what: "El Extractor perfora un yacimiento mientras su red tenga energía; el Generador la da quemando ramas, troncos o carbón.",
    how: "Ancla el Extractor sobre el yacimiento, coloca el Generador cerca y tiende cable (Q › Tender cable) entre ambos: hasta 30 m por tramo, postes para más.",
    why: "Todo lo unido por cable es una red: si falta potencia, todas sus máquinas frenan por igual. Es la base de la colonia.",
  },
  {
    anim: "belts",
    title: "Cintas, Trazado 90° y Recogida",
    tag: "FASE 1 · LOGÍSTICA",
    tech: "logistics",
    what: "Las cintas llevan objetos de una boca OUT (cian) a una IN (ámbar) a 1,5 m/s; un clic en el suelo pone un soporte y la línea sigue.",
    how: "Tendiendo, T alterna entre curva y trazado recto a 90°. Apunta a un objeto sobre la cinta y pulsa E para cogerlo al vuelo.",
    why: "Las cintas a 90° encajan en la rejilla de cimientos y dejan líneas paralelas limpias hacia cada máquina.",
  },
  {
    anim: "routers",
    title: "Divisores, Unificadores y Filtros",
    tag: "FASE 1 · LOGÍSTICA",
    tech: "distribution",
    what: "El Divisor reparte por turnos entre 3 salidas; el Unificador junta 3 entradas en una. El Divisor inteligente filtra por objeto.",
    how: "En su página, cada salida del inteligente toma una regla: CUALQUIERA, un objeto, EXCEDENTE (solo si las demás se atascan) o CERRADA.",
    why: "Una línea de carbón alimenta varios generadores y el excedente nunca para la producción principal.",
  },
  {
    anim: "floors",
    title: "Arquitectura en Pisos",
    tag: "FASE 2 · CONSTRUCCIÓN",
    tech: "architecture",
    what: "Cimientos 8×8 con zapatas que salvan la pendiente, rampas que suben 2 m, muros de 4 m y elevadores de cinta entre pisos.",
    how: "Encadena cimientos en su rejilla de 8 m; dos rampas suben un piso. El elevador lleva objetos 4 m arriba (F lo invierte).",
    why: "Una base plana y por pisos deja ordenar líneas largas, ahorrar suelo y cumplir el objetivo de Fase 2 (4 cimientos).",
  },
  {
    anim: "steam",
    title: "Agua, Vapor 2× y Tanques",
    tag: "FASE 2 · FLUIDOS",
    tech: "steam",
    what: "La Bomba flota en el agua y la manda por tubería cian; la Turbina quema combustible y agua y da el triple que un generador.",
    how: "Bomba → tubería → Tanque (reserva) → Turbina. Un generador arranca la bomba; luego la turbina se mantiene sola.",
    why: "Una bomba alimenta dos turbinas a plena carga: el vapor es el salto de potencia que pide la Fase 2.",
  },
  {
    anim: "gas",
    title: "Atmósfera Tóxica, Gas y Refinería",
    tag: "FASE 2 · GASES",
    tech: "refining",
    what: "Las bolsas de gas guardan el titanio y el gas industrial. Sin Respirador R-7 el gas te quita salud en segundos.",
    how: "Equipa el R-7, pon el Colector de gas dentro de la bolsa y llévalo por tubería verde a un Tanque o a la Refinería.",
    why: "El polímero y los gases refinados abren las piezas de Nivel 3: sin la zona tóxica no hay órbita.",
  },
  {
    anim: "solar",
    title: "Ciclo Solar, Baterías y Jetpack",
    tag: "FASE 2 · ENERGÍA",
    tech: "solar_power",
    what: "El panel solar da hasta 120 kW según el sol; la red usa primero el sol y el sobrante carga las baterías.",
    how: "Une paneles y baterías a la misma red por cable. El Jetpack J-4 va en la ranura ESPALDA: Espacio en el aire para subir.",
    why: "Una batería cargada de día sostiene la fábrica en los 2,5 min de noche sin quemar combustible.",
  },
  {
    anim: "zipline",
    title: "Alta Tensión y Tirolina",
    tag: "FASE 3 · ENERGÍA",
    tech: "high_voltage",
    what: "Las torres de alta tensión llevan la red hasta 120 m por tramo. Con la tirolina en las manos se viaja colgado del cable.",
    how: "Junto a un cable con energía pulsa F para engancharte; al llegar a una torre saltas solo al siguiente tramo. Espacio te suelta.",
    why: "Une puestos lejanos a la base y te mueve entre ellos en segundos.",
  },
  {
    anim: "drones",
    title: "Logística Aérea (Drones)",
    tag: "FASE 3 · LOGÍSTICA",
    tech: "drones",
    what: "Un puerto en ENVÍO manda su carga por dron a los puertos en RECEPCIÓN del mismo canal (1–8).",
    how: "Coloca dos puertos, pon uno en ENVÍO y otro en RECEPCIÓN con el mismo canal, deja el dron en el de envío y dale energía.",
    why: "Trae material de puestos remotos sin tender kilómetros de cinta: cuenta como logística pesada en Fase 3.",
  },
  {
    anim: "trains",
    title: "Red Ferroviaria (Trenes)",
    tag: "FASE 3 · LOGÍSTICA",
    tech: "trains",
    what: "Las estaciones en CARGA llenan el tren de su línea y las de DESCARGA lo vacían; la vía cruza el agua sobre pilares.",
    how: "Tiende vía entre dos estaciones de la misma línea, despliega el tren en una y alimenta ambas. E en la locomotora para subir.",
    why: "Mueve cientos de objetos por viaje entre regiones: la columna vertebral de una megafábrica.",
  },
  {
    anim: "orbital",
    title: "Uranio, Fisión 3 MW y Manufactura",
    tag: "FASE 4 · ORBITAL",
    tech: "manufacturing",
    what: "El Reactor quema barras de combustible y da 3 MW con agua de refrigeración; el Manufacturador une 3 entradas en piezas orbitales.",
    how: "Reactor con 2 bombas de agua por tubería; 3 cintas a 90° en paralelo al Manufacturador; sus piezas, al Nexo.",
    why: "Módulos orbitales y núcleos de propulsión completan el cargamento final: el Nexo sella y lanza la Fase 4 a órbita.",
  },
];
