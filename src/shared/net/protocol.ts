import type { Blueprint } from "../blueprints/blueprint";
import type { BlueprintClientMsg, BlueprintServerMsg } from "../blueprints/msgs";
/**
 * Wire protocol. Events (join, mining, inventory…): JSON text frames, low frequency. The hot path (player state,
 * snapshots) is binary: binary.ts, re-exported here.
 */
import type { CampaignState } from "../campaign/phases";
import type { CapsuleClientMsg, CapsuleServerMsg, CapsuleState } from "../capsules/capsule";
import type { ChatClientMsg, ChatLine, ChatServerMsg } from "../chat/chat";
import type { ItemId } from "../data/items";
import type { StructureState, StructureType } from "../data/structures";
import type { TechId, TechState } from "../data/tech";
import type { OverclockClientMsg, OverclockServerMsg } from "../overclock/msgs";
import type { BeltState, BuildClientMsg, BuildServerMsg, CableState, MachineState } from "./buildMsgs";
import type { CampaignClientMsg, CampaignServerMsg } from "./campaignMsgs";
import type { DroneClientMsg, DroneServerMsg, DroneState } from "./droneMsgs";
import type { PipeClientMsg, PipeServerMsg, PipeState } from "./pipeMsgs";
import type { GearState, SurvivalClientMsg, SurvivalServerMsg } from "./survivalMsgs";
import type { RailState, TrainClientMsg, TrainServerMsg, TrainState } from "./trainMsgs";

export * from "./binary";

// ---------- JSON events ----------

export type { BeltItem, BeltState, CableState, GhostState, MachineOp, MachineState } from "./buildMsgs";
export type { PipeState } from "./pipeMsgs";
export type { GearState, HealthState } from "./survivalMsgs";

/** Building pieces: place one where the player aims (the server snaps it like the client), or take one down. */
export type StructureClientMsg =
  | { t: "structure"; exact?: boolean; type: StructureType; x: number; y: number; z: number; rot: number }
  /** A row (Zoop): the aim of each piece in order, placed all at once or not at all (rules/zoop.ts). */
  | { t: "structure_zoop"; type: StructureType; pieces: Array<{ x: number; y: number; z: number; rot: number }> }
  | { t: "unstructure"; id: number };

export type StructureServerMsg =
  | { t: "structures"; list: StructureState[] }
  | { t: "unstructure"; id: number }
  | { t: "structured"; ok: boolean; reason?: string };

export interface PlayerInfo {
  id: number;
  name: string;
  /** Suit accent hue 0..360. */
  hue: number;
}

export type Inventory = Partial<Record<ItemId, number>>;

/** Research: pick the room's active technology (deliveries are a "machine" op on a nexus: `contribute`). */
export type TechClientMsg = { t: "research"; tech: TechId };

export type TechServerMsg =
  /** The room's research changed (picked, materials delivered, unlocked). */
  | { t: "tech"; tech: TechState }
  /** A technology was completed: `by` delivered the last material (null: a belt did). */
  | { t: "techUnlocked"; tech: TechId; by: string | null };

/** A player's fabrication queue: recipe ids in order, seconds spent on the first. */
export interface QueueState {
  jobs: string[];
  elapsed: number;
}

export type ClientMsg =
  | import("../orbit/model").Command
  | import("../horizon/model").HorizonCommand
  /** `token`: the operator's secret (never shown to others); `pass`/`private`: a new room's access (or its password). */
  /** `lang`: the language the player reads in (none: Spanish, as clients before the game spoke two). */
  | { t: "hello"; name: string; hue: number; token?: string; pass?: string; private?: boolean; lang?: string }
  /** The player changed language while playing. */
  | { t: "lang"; lang: string }
  | { t: "mine"; node: number }
  | { t: "pickup"; id: number }
  | { t: "craft"; recipe: string; count: number }
  | { t: "cancel"; slot: number }
  | { t: "ping"; id: number }
  | BuildClientMsg
  | PipeClientMsg
  | SurvivalClientMsg
  | TechClientMsg
  | import("../gravity/msgs").GravityClientMsg
  | StructureClientMsg
  | DroneClientMsg
  | TrainClientMsg
  | import("../industry/state").Order
  | CampaignClientMsg
  | OverclockClientMsg
  | import("../vehicles/msgs").RoverClientMsg
  | import("../build/msgs").PrecisionMsg
  | import("../control/pins").PinMsg
  | BlueprintClientMsg
  | CapsuleClientMsg
  | import("../logic/msgs").LogicClientMsg
  | import("../robots/msgs").RobotClientMsg
  | ChatClientMsg;

export type ServerMsg =
  | import("../orbit/model").Signal
  | import("../horizon/model").HorizonSignal
  | {
      t: "welcome";
      horizon?: import("../horizon/model").HState;
      orbit?: import("../orbit/model").View;
      rovers?: import("../vehicles/rover").RoverState[];
      pins?: import("../control/pins").Pin[];
      blueprints?: Blueprint[];
      id: number;
      room: string;
      seed: number;
      time: number;
      players: PlayerInfo[];
      nodes: Array<[id: number, amount: number]>;
      /** Branch piles currently taken (all others are available). */
      taken: number[];
      inventory: Inventory;
      /** What the player wears. */
      gear: GearState;
      /** Where they stood when they last left (missing for a new player: they start by the origin). */
      spawn?: { x: number; y: number; z: number; yaw: number };
      /** The room is hidden from the public list / needs a password (missing from older servers). */
      access?: { private: boolean; locked: boolean };
      machines: MachineState[];
      cables: CableState[];
      belts: BeltState[];
      pipes: PipeState[];
      /** Trees cut down so far (they never regrow). */
      felled: number[];
      /** The room's research. */
      tech: TechState;
      /** The room's co-op campaign. */
      campaign: CampaignState;
      industry?: import("../industry/state").Report;
      structures: StructureState[];
      day: number; // the room's solar clock, 0..1 (dayCycle.ts)
      drones: DroneState[]; // the drones in the air
      rails: RailState[];
      trains: TrainState[];
      /** Stratic Cores collected so far (they never come back). */
      cores: number[];
      /** The room's last chat lines, oldest first. */
      chat: ChatLine[];
      /** v24: capsules worked on or open, alternative recipes unlocked, robot jobs under way. */
      capsules?: CapsuleState[];
      alts?: string[];
      robots?: import("../robots/robots").RobotJob[];
    }
  | { t: "join"; player: PlayerInfo }
  | { t: "leave"; id: number }
  | { t: "node"; id: number; amount: number }
  | { t: "hit"; player: number; node: number; ok: boolean }
  | { t: "taken"; id: number; by: number }
  | { t: "respawn"; ids: number[] }
  | { t: "inv"; inventory: Inventory }
  | { t: "queue"; queue: QueueState }
  | { t: "pong"; id: number; time: number }
  | { t: "error"; message: string }
  /** Sent as the socket opens: which run of the server this is (a new one after every restart or deploy). */
  | { t: "server"; boot: string }
  /** A new version is being deployed: `soon` in `secs` seconds (an early warning), `now` as the server stops. */
  | { t: "deploy"; stage: "soon" | "now"; secs?: number; message: string }
  | BuildServerMsg
  | PipeServerMsg
  | SurvivalServerMsg
  | TechServerMsg
  | StructureServerMsg
  | DroneServerMsg
  | TrainServerMsg
  | import("../industry/state").Update
  | CampaignServerMsg
  | OverclockServerMsg
  | import("../vehicles/msgs").RoverServerMsg
  | { t: "precision_result"; ok: boolean; reason?: string; action: import("../build/msgs").PrecisionMsg["t"] }
  | { t: "pins"; list: import("../control/pins").Pin[] }
  | BlueprintServerMsg
  | CapsuleServerMsg
  | import("../robots/msgs").RobotServerMsg
  | ChatServerMsg;
