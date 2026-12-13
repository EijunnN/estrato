import { type CampaignState, phaseDef, phaseReady } from "../campaign/phases";
import { MACHINES, type MachineType } from "../data/machines";
import { TECH_BY_ID, type TechId, type TechState, techDone } from "../data/tech";
import { REQUIRED_DECKS } from "../gravity/deeds";
import type { CableState, GearState, Inventory, MachineState } from "../net/protocol";
import { networks } from "../rules/network";

export interface StepState {
  campaign: CampaignState;
  tech: TechState;
  gear: Pick<GearState, "face">;
  inventory: Inventory;
  machines: readonly (Pick<MachineState, "type"> & Partial<MachineState>)[];
  structures?: Iterable<{ type: string }>;
  cables?: Iterable<CableState>;
  pipes?: Iterable<CableState>;
  train?: boolean;
  player?: { x: number; z: number };
}
export function nextStep(s: StepState): string {
  const { campaign: c, machines: ms, tech, inventory } = s;
  if (c.completed) return "";
  const goal = phaseDef(c).objectives.find((o) => !c.done.includes(o.id));
  const find = (type: MachineType) => ms.find((m) => m.type === type);
  const place = (type: MachineType) =>
    `Q → ${inventory[MACHINES[type].item] ? "Inventario · coloca" : "fabrica y coloca"} ${MACHINES[type].name}`;
  const far =
    s.player &&
    find("nexus") &&
    !ms.some((m) => m.type === "nexus" && Math.hypot((m.x ?? 0) - s.player!.x, (m.z ?? 0) - s.player!.z) < 16);
  const compass = far ? " · Mira ◆ NEXO en la brújula" : "";
  const research = (id: TechId): string => {
    const req = TECH_BY_ID[id].requires.find((r) => !techDone(tech, r));
    if (req) return research(req);
    return (
      (tech.active === id ? "Entrega materiales en el Nexo (E) para " : "K → elige ") +
      TECH_BY_ID[id].name +
      (tech.active === id ? "" : " y entrega en el Nexo (E)") +
      compass
    );
  };
  const joined = (links: Iterable<CableState> | undefined, a: MachineType, b: MachineType) => {
    const ids = new Map(ms.map((m) => [m.id, m.type]));
    return networks(
      [...ids.keys()].filter((id): id is number => id !== undefined),
      links ?? [],
    ).some((g) => g.some((id) => ids.get(id) === a) && g.some((id) => ids.get(id) === b));
  };
  if (!goal) {
    if (!find("nexus")) return `${place("nexus")} para entregar el cargamento`;
    return (
      (phaseReady(c)
        ? "Nexo (E) → Sellar y lanzar la fase"
        : "Entrega en el Nexo (E o cinta) · Clic en materiales de Q/K para ver su ficha") + compass
    );
  }
  if (c.phase === 8) return goal.hint;
  switch (goal.id) {
    case "plasma":
      return !find("fusion")
        ? place("fusion")
        : "Ensambla helio-3 + refrigerante. Añade celdas, agua y una carga eléctrica";
    case "antipower":
      return !find("annihilator")
        ? place("annihilator")
        : "Ensambla materia estabilizada + núcleo cuántico. Conecta agua y alimenta la red";
    case "dual_grid":
      return "Conecta las dos centrales al mismo acelerador en marcha y comprueba el consumo";
    case "graviton":
      return !find("graviton_synth")
        ? place("graviton_synth")
        : "Carga materia estabilizada y superconductores. El sintetizador pide 6 MW";
    case "field":
      return !find("gravity_field") ? place("gravity_field") : "Abre el generador (E) y elige Gravedad reducida";
    case "levitation":
      return !find("grav_anchor")
        ? place("grav_anchor")
        : `Activa el anclaje, coloca ${REQUIRED_DECKS} cimientos antigravitacionales y pon una máquina en marcha encima`;
    case "grav_logistics":
      return "Q → Logística · Une dos acopladores del mismo canal o tiende un conducto gravitacional";
    case "warp":
      return !find("field_forge")
        ? place("field_forge")
        : "En la forja (E) elige Motor D y lleva núcleos AG, antimateria y helio-3";
    case "strata":
      return "Q → Extracción · Coloca y alimenta un extractor profundo en un yacimiento libre";
    case "cryogenics":
      return !find("cryostat")
        ? "Destila gas con helio-3. Ensambla iridio + cobre para obtener superconductores"
        : !find("cooling_tower")
          ? "Q → Energía · Carga dos refrigerantes en una torre y conecta una bomba"
          : "Une la torre al acelerador por tubería de agua. Carga helio-3 y superconductores";
    case "confinement":
      return !find("containment")
        ? "Lleva la materia exótica del acelerador a una cámara de contención"
        : "Carga materia estabilizada, CPU cuánticas y superconductores en el fabricador";
    case "recon":
      if (!c.flags.includes("scan")) return "1/3 · Pulsa V para localizar yacimientos";
      if (!c.flags.includes("ferrite") && !inventory.ferrite_ore)
        return "2/3 · Sigue la señal de Ferrita y golpea la mena con el pico";
      return "3/3 · Busca ramas en el suelo y recógelas con E";
    case "first_power":
      if (!find("extractor")) return `1/4 · ${place("extractor")} en un yacimiento`;
      if (!find("generator")) return `2/4 · ${place("generator")}`;
      if (!joined(s.cables, "generator", "extractor")) return "3/4 · Q → Cable · une Generador y Extractor";
      return "4/4 · Carga ramas en el Generador (E) y activa el Extractor";
    case "smelt_nexus":
      if (!find("smelter")) return `1/2 · ${place("smelter")}`;
      return find("nexus")
        ? `2/2 · Abre el Nexo (E) para investigar${compass}`
        : `2/2 · ${place("nexus")} para investigar (K) y entregar fases`;
    case "first_belt":
      return !techDone(tech, "logistics")
        ? `1/2 · ${research("logistics")}`
        : "2/2 · Q → Cintas · conecta la Fundidora a un Almacén o Nexo";
    case "compound": {
      const n = Array.from(s.structures ?? []).filter((x) => x.type === "foundation").length;
      if (n < 4 && !techDone(tech, "architecture") && !(inventory.foundation ?? 0))
        return `1/3 · ${research("architecture")} para colocar Cimientos`;
      if (n < 4) return `1/3 · Q → Construcción · coloca 4 Cimientos (${n}/4)`;
      if (!find("assembler")) return `2/3 · ${techDone(tech, "assembly") ? place("assembler") : research("assembly")}`;
      return "3/3 · Conecta energía, elige receta (E) y alimenta ambas entradas del Ensamblador";
    }
    case "steam":
      if (!find("pump")) return `1/3 · ${techDone(tech, "steam") ? `${place("pump")} en el lago` : research("steam")}`;
      if (!find("turbine")) return `2/3 · ${place("turbine")}`;
      return (
        "3/3 · " +
        (joined(s.pipes, "pump", "turbine")
          ? "Carga combustible en la Turbina y alimenta la Bomba"
          : "Une Bomba y Turbina con tuberías (Q)")
      );
    case "toxic":
      if (!s.gear.face)
        return (
          "1/3 · " +
          (techDone(tech, "hazmat")
            ? "Q → Equipo · ponte el Respirador R-7"
            : "Investiga Supervivencia tóxica (K) y equipa el Respirador R-7 (Q)")
        );
      if (!ms.some((m) => m.type === "extractor" && m.ore === "titanium_ore"))
        return "2/3 · Escanea (V) hacia el humo verde y coloca un Extractor en Titanio";
      if (!find("gas_collector") && !techDone(tech, "refining") && !inventory.gas_collector)
        return `3/3 · ${research("refining")} para instalar el Colector de gas`;
      return (
        "3/3 · " +
        (find("gas_collector")
          ? "Une el Colector de gas por tubería a un Tanque o Refinería"
          : "Coloca un Colector de gas dentro del humo verde y conéctalo a un Tanque")
      );
    case "high_power":
      if (!find("manufacturer"))
        return `1/3 · ${techDone(tech, "manufacturing") ? place("manufacturer") : research("manufacturing")}`;
      if (find("reactor")) return "2/3 · Pon en marcha el Reactor con agua y barras nucleares";
      if (!find("solar")) return `2/3 · ${techDone(tech, "solar_power") ? place("solar") : research("solar_power")}`;
      return `3/3 · ${find("battery") ? "Conecta el panel solar y la Batería con cable" : place("battery")}`;
    case "fission":
      if (!find("reactor")) return `1/3 · ${techDone(tech, "nuclear") ? place("reactor") : research("nuclear")}`;
      return find("reactor")?.water
        ? "3/3 · Carga barras nucleares en el Reactor y activa la red"
        : "2/3 · Conecta una Bomba por tubería para refrigerar el Reactor";
    case "integrated":
    case "heavy_logistics":
      return transport(s, goal.id === "integrated", research);
    default:
      return goal.hint;
  }
}

function transport(s: StepState, both: boolean, research: (t: TechId) => string) {
  const ports = s.machines.filter((m) => m.type === "drone_port" && !m.standby);
  const senders = ports.filter((m) => m.droneMode === "send" && m.hasDrone);
  const route = ports.some((m) => m.droneMode === "receive" && senders.some((a) => a.channel === m.channel));
  if (!s.train && (route || (!ports.length && techDone(s.tech, "trains")))) {
    if (!techDone(s.tech, "trains")) return `1/3 · ${research("trains")}`;
    if (s.machines.filter((m) => m.type === "train_station").length < 2)
      return "2/3 · Une dos estaciones de la misma línea con vías";
    return "3/3 · Despliega un tren en la estación (E) y revisa la ruta";
  }
  if (!both && s.train) return "Línea de tren activa";
  if (!techDone(s.tech, "drones")) return `1/3 · ${research("drones")}`;
  if (ports.length < 2) return "2/3 · Coloca y activa dos Puertos de drones";
  return senders.length
    ? `3/3 · Configura RECEPCIÓN en el canal ${senders[0]?.channel}`
    : "3/3 · Instala un dron en el puerto de ENVÍO (E)";
}
