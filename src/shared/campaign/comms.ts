import type { ObjectiveId } from "./phases";

/**
 * Transmissions from Orbital Control: sober, technical, atmospheric. Sent by the server when a room opens, when an
 * objective is met and after every launch; the HUD band shows them (client/campaign/CommsBand.ts).
 */

export const COMMS_FROM = "CONTROL ORBITAL // PROYECTO ESTRATO";

/** The briefing of each phase (sent when it starts, and to a player joining during it). */
export const PHASE_BRIEF: Record<number, string> = {
  1: "Enlace de telemetría estable. Inicia extracción de ferrita y despliegue de energía base.",
  2: "Fase 2 autorizada. Expande la planta: ensamblaje, vapor presurizado y extracción en atmósfera tóxica.",
  3: "Fase 3 autorizada. Establece logística de largo alcance y potencia de alto calibre.",
  4: "Fase 4 autorizada. Ensamblaje orbital del Proyecto Estrato. Prioridad máxima.",
};

/** When an objective is met. */
export const OBJECTIVE_DONE: Record<ObjectiveId, string> = {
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
  integrated: "Red integrada: drones y ferrocarril operando en paralelo.",
};

/** A phase with every objective met but cargo still missing, or both done. */
export const OBJECTIVES_MET = "Objetivos operativos cumplidos. Completa el cargamento de fase en un Nexo.";
export const READY_TO_LAUNCH = "Cargamento sellado al cien por cien. Autorizado el lanzamiento desde cualquier Nexo.";

/** After a launch: phase n went up. */
export const LAUNCHED: Record<number, string> = {
  1: "Cápsula de Fase 1 en órbita. Recepción confirmada. Buen trabajo, colonia.",
  2: "Cápsula de Fase 2 acoplada. La frontera industrial queda registrada.",
  3: "Cápsula de Fase 3 en órbita de transferencia. Red de largo alcance validada.",
  4: "Ensamblaje orbital completado. Proyecto Estrato operativo. Colonia Estrato: bienvenida a la órbita.",
};
