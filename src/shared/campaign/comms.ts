import { EN_COMMS, EN_LAUNCHED, EN_OBJECTIVE_DONE, EN_PHASE_BRIEF } from "../i18n/catalog/en/campaign/comms";
import { localizeText } from "../i18n/localize";
import type { ObjectiveId } from "./phases";

/**
 * Transmissions from Orbital Control: sober, technical, atmospheric. Sent by the server when a room opens, when an
 * objective is met and after every launch; the HUD band shows them (client/campaign/CommsBand.ts).
 */

/** The sender, and what Control says when a phase's objectives are met (cargo missing) or the cargo is full too. */
export const COMMS = localizeText(
  "comms",
  {
    from: "CONTROL ORBITAL // PROYECTO ESTRATO",
    objectivesMet: "Objetivos operativos cumplidos. Completa el cargamento de fase en un Nexo.",
    ready: "Cargamento sellado al cien por cien. Autorizado el lanzamiento desde cualquier Nexo.",
  },
  { en: EN_COMMS },
);

/** The briefing of each phase (sent when it starts, and to a player joining during it). */
export const PHASE_BRIEF: Record<number, string> = localizeText(
  "phaseBrief",
  {
    1: "…Aquí Estrato. Recibimos tu señal. Necesitamos ferrita y cobre para montar los primeros puertos orbitales.",
    2: "Fase 2 autorizada. Expande la planta: ensamblaje, vapor presurizado y extracción en atmósfera tóxica.",
    3: "Fase 3 autorizada. Establece logística de largo alcance y potencia de alto calibre.",
    6: "Fase 6 · Revolución energética. Ensambla celdas de fusión y cápsulas de antimateria. La estación necesita reservas.",
    5: "Fase 5 · El umbral cuántico. La singularidad altera los sensores orbitales. Investiga el subsuelo y envía núcleos cuánticos.",
    4: "Fase 4 autorizada. Ensamblaje orbital del Proyecto Estrato. Prioridad máxima.",
    8: "Aurora autorizada. Pulsa O junto a un poste eléctrico para iniciar la construcción del puerto.",
    7: "Fase 7 · La gravedad es una elección. La singularidad curva nuestras órbitas. Cristaliza materia estabilizada y aprende a anular el peso.",
    9: "Fase 9 · Proyecto Horizonte de Sucesos. Sube a la estación, abre la consola del proyecto con J y mide la singularidad.",
  },
  { en: EN_PHASE_BRIEF },
);

/** When an objective is met. */
export const OBJECTIVE_DONE: Record<ObjectiveId, string> = localizeText(
  "objectiveDone",
  {
    recon: "Reconocimiento registrado. Composición del terreno confirmada.",
    first_power: "Red eléctrica primaria en línea. Consumo dentro de márgenes.",
    smelt_nexus: "Fundición y Nexo detectados. Canal de investigación abierto.",
    first_belt: "Primera línea automática confirmada. Flujo de material estable.",
    compound: "Producción compuesta verificada. Cimentación de planta aceptada.",
    steam: "Circuito de vapor presurizado operativo. Turbina sincronizada.",
    toxic: "Extracción en atmósfera hostil confirmada. Filtros del operador nominales.",
    heavy_logistics: "Logística pesada en servicio. Rutas registradas en telemetría.",
    high_power: "Potencia de alto calibre disponible. Manufactura autorizada.",
    fission: "Fisión controlada. Refrigeración dentro de parámetros.",
    plasma: "Primera luz. La central de fusión ya entrega potencia.",
    antipower: "La central de antimateria entra en carga.",
    dual_grid: "Red estelar sincronizada. El acelerador recibe energía de las dos centrales.",
    strata: "Sondeo profundo confirmado. El iridio y el helio-3 ya están disponibles.",
    cryogenics: "Campo magnético frío y estable. Acelerador en línea.",
    confinement: "Confinamiento verificado. Prepara la carga científica en el Nexo.",
    graviton: "Primer cristal gravitónico confirmado. La materia ya obedece al campo.",
    field: "Campo gravitacional local estable. Los sensores registran peso alterado en la colonia.",
    levitation: "Industria suspendida en servicio. La estructura flota dentro de márgenes.",
    grav_logistics: "Carga en tránsito sin peso. Logística gravitacional validada.",
    spaceport: "Aurora lista para embarcar.",
    dock: "Acoplamiento confirmado. Bienvenidos a la estación.",
    eva: "Traje EVA en línea.",
    rock: "Primera muestra orbital recibida.",
    spacework: "Producción orbital confirmada.",
    convoy: "Puente logístico operativo.",
    scope:
      "AURA · La energía disponible supera la producción de la colonia. Autorizado el Proyecto Horizonte de Sucesos.",
    warp: "Motor de distorsión ensamblado. La estación prepara el dique de la nave de tránsito.",
    echo: "AURA · Órbita de trabajo fijada fuera del horizonte. Ya sabemos por dónde acercarnos.",
    umbra: "AURA · Base profunda estable y abastecida. Umbra tiene camino de ida y de vuelta.",
    corona: "AURA · Primer enlace activo. La energía de la singularidad ya alimenta una red de la colonia.",
    dawn: "AURA · Corona de Horizonte en servicio.",
    integrated: "Red integrada: drones y ferrocarril operando en paralelo.",
  },
  { en: EN_OBJECTIVE_DONE },
);

/** After a launch: phase n went up. */
export const LAUNCHED: Record<number, string> = localizeText(
  "launched",
  {
    1: "Cápsula de Fase 1 en órbita. Recepción confirmada. Buen trabajo, colonia.",
    2: "Cápsula de Fase 2 acoplada. La frontera industrial queda registrada.",
    3: "Cápsula de Fase 3 en órbita de transferencia. Red de largo alcance validada.",
    6: "Reservas orbitales recibidas. Ya tenemos energía para estudiar la gravedad de la singularidad.",
    5: "Núcleos cuánticos recibidos. Estación lista para investigar nuevas fuentes de energía.",
    8: "AURA · Datos verificados. Proyecto Horizonte de Sucesos autorizado.",
    7: "Componentes de tránsito recibidos. La estación construye la nave: pronto podréis abandonar la superficie.",
    9: "AURA · La primera vez que miramos al cielo, buscábamos una forma de salir de este mundo. Hoy, desde aquí, podemos mantenerlo encendido.",
    4: "Ensamblaje orbital completado. Proyecto Estrato operativo. Colonia Estrato: bienvenida a la órbita.",
  },
  { en: EN_LAUNCHED },
);
