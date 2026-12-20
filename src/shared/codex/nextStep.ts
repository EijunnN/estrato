import { type CampaignState, phaseDef, phaseReady } from "../campaign/phases";
import { MACHINES, type MachineType } from "../data/machines";
import { TECH_BY_ID, type TechId, type TechState, techDone } from "../data/tech";
import { REQUIRED_DECKS } from "../gravity/deeds";
import { t } from "../i18n/t";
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
  const family = (type: MachineType) => (type.startsWith("pump") ? "pump" : type === "thermal" ? "turbine" : type);
  const find = (type: MachineType) => ms.find((m) => family(m.type) === type);
  const place = (type: MachineType) =>
    t(inventory[MACHINES[type].item] ? "guide.placeHave" : "guide.placeMake", { name: MACHINES[type].name });
  const far =
    s.player &&
    find("nexus") &&
    !ms.some((m) => m.type === "nexus" && Math.hypot((m.x ?? 0) - s.player!.x, (m.z ?? 0) - s.player!.z) < 16);
  const compass = far ? ` · ${t("guide.compass")}` : "";
  const research = (id: TechId): string => {
    const req = TECH_BY_ID[id].requires.find((r) => !techDone(tech, r));
    if (req) return research(req);
    return (
      t(tech.active === id ? "guide.researchActive" : "guide.researchPick", { tech: TECH_BY_ID[id].name }) + compass
    );
  };
  const joined = (links: Iterable<CableState> | undefined, a: MachineType, b: MachineType) => {
    const ids = new Map(ms.map((m) => [m.id, family(m.type)]));
    return networks(
      [...ids.keys()].filter((id): id is number => id !== undefined),
      links ?? [],
    ).some((g) => g.some((id) => ids.get(id) === a) && g.some((id) => ids.get(id) === b));
  };
  if (!goal) {
    if (c.industryPending) return t("industry.gate");
    if (!find("nexus")) return t("guide.deliverCargo", { place: place("nexus") });
    return t(phaseReady(c) ? "guide.sealPhase" : "guide.deliver") + compass;
  }
  if (c.phase === 8) return goal.hint;
  switch (goal.id) {
    case "plasma":
      return !find("fusion") ? place("fusion") : t("guide.plasma");
    case "antipower":
      return !find("annihilator") ? place("annihilator") : t("guide.antipower");
    case "dual_grid":
      return t("guide.dualGrid");
    case "graviton":
      return !find("graviton_synth") ? place("graviton_synth") : t("guide.graviton");
    case "field":
      return !find("gravity_field") ? place("gravity_field") : t("guide.field");
    case "levitation":
      return !find("grav_anchor") ? place("grav_anchor") : t("guide.levitation", { decks: REQUIRED_DECKS });
    case "grav_logistics":
      return t("guide.gravLogistics");
    case "warp":
      return !find("field_forge") ? place("field_forge") : t("guide.warp");
    case "strata":
      return t("guide.strata");
    case "cryogenics":
      return !find("cryostat")
        ? t("guide.cryoGas")
        : !find("cooling_tower")
          ? t("guide.cryoTower")
          : t("guide.cryoPipe");
    case "confinement":
      return !find("containment") ? t("guide.confineMatter") : t("guide.confineFab");
    case "recon":
      if (!c.flags.includes("scan")) return `1/3 · ${t("guide.reconScan")}`;
      if (!c.flags.includes("ferrite") && !inventory.ferrite_ore) return `2/3 · ${t("guide.reconFerrite")}`;
      return `3/3 · ${t("guide.reconBranches")}`;
    case "first_power":
      if (!find("extractor")) return `1/4 · ${t("guide.onDeposit", { place: place("extractor") })}`;
      if (!find("generator")) return `2/4 · ${place("generator")}`;
      if (!joined(s.cables, "generator", "extractor")) return `3/4 · ${t("guide.linkCable")}`;
      return `4/4 · ${t("guide.fuelGenerator")}`;
    case "smelt_nexus":
      if (!find("smelter")) return `1/2 · ${place("smelter")}`;
      return find("nexus")
        ? `2/2 · ${t("guide.openNexus")}${compass}`
        : `2/2 · ${t("guide.placeNexus", { place: place("nexus") })}`;
    case "first_belt":
      return !techDone(tech, "logistics") ? `1/2 · ${research("logistics")}` : `2/2 · ${t("guide.firstBelt")}`;
    case "compound": {
      const n = Array.from(s.structures ?? []).filter((x) => x.type === "foundation").length;
      if (n < 4 && !techDone(tech, "architecture") && !(inventory.foundation ?? 0))
        return `1/3 · ${t("guide.foundationsTech", { research: research("architecture") })}`;
      if (n < 4) return `1/3 · ${t("guide.foundationsPlace", { n })}`;
      if (!find("assembler")) return `2/3 · ${techDone(tech, "assembly") ? place("assembler") : research("assembly")}`;
      return `3/3 · ${t("guide.assemblerSetup")}`;
    }
    case "steam":
      if (!find("pump"))
        return `1/3 · ${techDone(tech, "steam") ? t("guide.pumpLake", { place: place("pump") }) : research("steam")}`;
      if (!find("turbine")) return `2/3 · ${place("turbine")}`;
      return `3/3 · ${joined(s.pipes, "pump", "turbine") ? t("guide.steamFeed") : t("guide.steamPipe")}`;
    case "toxic":
      if (!s.gear.face) return `1/3 · ${techDone(tech, "hazmat") ? t("guide.toxicGear") : t("guide.toxicResearch")}`;
      if (!ms.some((m) => m.type === "extractor" && m.ore === "titanium_ore"))
        return `2/3 · ${t("guide.toxicTitanium")}`;
      if (!find("gas_collector") && !techDone(tech, "refining") && !inventory.gas_collector)
        return `3/3 · ${t("guide.collectorTech", { research: research("refining") })}`;
      return `3/3 · ${find("gas_collector") ? t("guide.collectorPipe") : t("guide.collectorPlace")}`;
    case "high_power":
      if (!find("manufacturer"))
        return `1/3 · ${techDone(tech, "manufacturing") ? place("manufacturer") : research("manufacturing")}`;
      if (find("reactor")) return `2/3 · ${t("guide.reactorStart")}`;
      if (!find("solar")) return `2/3 · ${techDone(tech, "solar_power") ? place("solar") : research("solar_power")}`;
      return `3/3 · ${find("battery") || find("battery_bank") ? t("guide.solarBattery") : place("battery")}`;
    case "fission":
      if (!find("reactor")) return `1/3 · ${techDone(tech, "nuclear") ? place("reactor") : research("nuclear")}`;
      return find("reactor")?.water ? `3/3 · ${t("guide.reactorFuel")}` : `2/3 · ${t("guide.reactorCool")}`;
    case "integrated":
    case "heavy_logistics":
      return transport(s, goal.id === "integrated", research);
    default:
      return goal.hint;
  }
}

function transport(s: StepState, both: boolean, research: (id: TechId) => string) {
  const ports = s.machines.filter((m) => m.type === "drone_port" && !m.standby);
  const senders = ports.filter((m) => m.droneMode === "send" && m.hasDrone);
  const route = ports.some((m) => m.droneMode === "receive" && senders.some((a) => a.channel === m.channel));
  if (!s.train && (route || (!ports.length && techDone(s.tech, "trains")))) {
    if (!techDone(s.tech, "trains")) return `1/3 · ${research("trains")}`;
    if (s.machines.filter((m) => m.type === "train_station").length < 2) return `2/3 · ${t("guide.stationsLink")}`;
    return `3/3 · ${t("guide.trainDeploy")}`;
  }
  if (!both && s.train) return t("guide.trainActive");
  if (!techDone(s.tech, "drones")) return `1/3 · ${research("drones")}`;
  if (ports.length < 2) return `2/3 · ${t("guide.dronePorts")}`;
  return senders.length
    ? `3/3 · ${t("guide.droneReceive", { channel: senders[0]?.channel ?? "" })}`
    : `3/3 · ${t("guide.droneSend")}`;
}
