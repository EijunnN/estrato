import type { ObjectiveId } from "../../shared/campaign/phases";
import type { StructureType } from "../../shared/data/structures";
import { type TechState, techDone } from "../../shared/data/tech";
import type { BeltState, CableState, GearState, Inventory, MachineState, PipeState } from "../../shared/net/protocol";
import { networks } from "../../shared/rules/network";
import type { TrainState } from "../../shared/trains/trainState";

/** What the campaign reads of a room to tell which objectives are met: the world as it stands, nothing pressed. */
export interface CampaignWorld {
  machines: MachineState[];
  cables: Iterable<CableState>;
  belts: Iterable<Pick<BeltState, "from" | "to">>;
  pipes: Iterable<Pick<PipeState, "a" | "b">>;
  structures: Iterable<{ type: StructureType }>;
  trains: Iterable<Pick<TrainState, "status">>;
  /** The players in the room now. */
  players: Iterable<{ inventory: Inventory; gear: GearState }>;
  tech: TechState;
  /** One-off deeds seen so far ("ferrite", "branches", "scan"). */
  flags: readonly string[];
}

/** Groups of machine ids joined by links (cables or pipes): union-find over the pairs. */
function groups(pairs: Iterable<[number, number]>): (id: number) => number {
  const up = new Map<number, number>();
  const find = (x: number): number => {
    let r = x;
    while (up.has(r) && up.get(r) !== r) r = up.get(r)!;
    up.set(x, r);
    return r;
  };
  for (const [a, b] of pairs) {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) up.set(ra, rb);
  }
  return find;
}

const has = (w: CampaignWorld, pred: (m: MachineState) => boolean) => w.machines.some(pred);

/** Two machines matching `a` and `b` share a group (`group`: id → its group). */
function together(
  w: CampaignWorld,
  group: (id: number) => number,
  a: (m: MachineState) => boolean,
  b: (m: MachineState) => boolean,
) {
  const left = new Set(w.machines.filter(a).map((m) => group(m.id)));
  return w.machines.some((m) => b(m) && left.has(group(m.id)));
}

function cableGroups(w: CampaignWorld): (id: number) => number {
  const index = new Map<number, number>();
  networks(
    w.machines.map((m) => m.id),
    w.cables,
  ).forEach((net, i) => {
    for (const id of net) index.set(id, i);
  });
  return (id) => index.get(id) ?? -id - 1;
}

const pipeGroups = (w: CampaignWorld) => groups([...w.pipes].map((p): [number, number] => [p.a, p.b]));

/** A drone route: a port sending with its drone on it and a port receiving on the same channel. */
export function droneRoute(w: CampaignWorld): boolean {
  const live = (m: MachineState) => m.type === "drone_port" && !m.standby;
  const senders = new Set(
    w.machines.filter((m) => live(m) && m.droneMode === "send" && m.hasDrone).map((m) => m.channel),
  );
  return w.machines.some((m) => live(m) && m.droneMode === "receive" && senders.has(m.channel));
}

/** A train deployed on a line it can run (some station of its line in reach). */
export const trainLine = (w: CampaignWorld) => [...w.trains].some((t) => t.status !== "no_route");

/** One-off deeds the players' state shows now: ferrite mined or drilled, branches picked up. */
export function deedsSeen(w: CampaignWorld): string[] {
  const out: string[] = [];
  const players = [...w.players];
  const drilling = has(w, (m) => m.type === "extractor" && m.ore === "ferrite_ore" && (m.working || m.stored > 0));
  if (drilling || players.some((p) => (p.inventory.ferrite_ore ?? 0) > 0)) out.push("ferrite");
  if (players.some((p) => (p.inventory.branches ?? 0) > 0)) out.push("branches");
  return out;
}

const working = (type: MachineState["type"]) => (m: MachineState) => m.type === type && m.working;
const is = (type: MachineState["type"]) => (m: MachineState) => m.type === type;

/** Is objective `id` met in the world `w`? */
export function objectiveMet(id: ObjectiveId, w: CampaignWorld): boolean {
  switch (id) {
    case "recon":
      return w.flags.includes("scan") || (w.flags.includes("ferrite") && w.flags.includes("branches"));
    case "first_power":
      return together(w, cableGroups(w), working("extractor"), is("generator"));
    case "smelt_nexus":
      return has(w, is("smelter")) && has(w, is("nexus"));
    case "first_belt": {
      const ends = new Set(w.machines.filter((m) => m.type === "storage" || m.type === "nexus").map((m) => m.id));
      return techDone(w.tech, "logistics") && [...w.belts].some((b) => ends.has(b.to));
    }
    case "compound":
      return has(w, working("assembler")) && [...w.structures].filter((s) => s.type === "foundation").length >= 4;
    case "steam":
      return together(w, pipeGroups(w), is("pump"), working("turbine"));
    case "toxic": {
      const masked = [...w.players].some((p) => !!p.gear.face);
      const titanium = has(w, (m) => m.type === "extractor" && m.ore === "titanium_ore");
      const store = (m: MachineState) => m.type === "fluid_tank" || m.type === "refinery";
      return masked && titanium && together(w, pipeGroups(w), is("gas_collector"), store);
    }
    case "heavy_logistics":
      return droneRoute(w) || trainLine(w);
    case "high_power": {
      const reactor = has(w, working("reactor"));
      return has(w, is("manufacturer")) && (reactor || together(w, cableGroups(w), is("solar"), is("battery")));
    }
    case "fission":
      return has(w, (m) => m.type === "reactor" && m.working && m.water > 0);
    case "integrated":
      return droneRoute(w) && trainLine(w);
  }
}
