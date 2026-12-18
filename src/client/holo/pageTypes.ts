import type { GearSlot, ItemId } from "../../shared/data/items";
import type { BeltTier, FilterRule } from "../../shared/data/ports";
import type { TechId } from "../../shared/data/tech";
import type { MsgArgs, MsgKey } from "../../shared/i18n/t";
import type { CampaignClientMsg } from "../../shared/net/campaignMsgs";
import type { DroneClientMsg } from "../../shared/net/droneMsgs";
import type { MachineOp } from "../../shared/net/protocol";
import type { TrainClientMsg } from "../../shared/net/trainMsgs";
import type { Action } from "../core/Input";
import type { HoloContext } from "./pages/context";

/** A dictionary key whose text takes no values: what a table of labels can hold and `t()` resolve at draw time. */
export type PlainKey = { [K in MsgKey]: [] extends MsgArgs<K> ? K : never }[MsgKey];

/** How wrist-menu pages talk to the menu: what they draw from, the pointer they read and the actions clicks ask for. */

/** The menu's cursor and mouse this frame, for pages that drag, zoom or use keys (the map). */
export interface HoloPointer {
  x: number;
  y: number;
  /** Mouse movement this frame, in canvas pixels. */
  dx: number;
  dy: number;
  down: boolean;
  pressed: boolean;
  /** Wheel steps (+ = down / out). */
  wheel: number;
  hover: string | null;
  dt: number;
  key: (a: Action) => boolean;
}

/** `capture`: the page took the mouse movement (the cursor stays put). */
export interface PointerResult {
  redraw?: boolean;
  capture?: boolean;
  action?: HoloAction;
}

/** What a click asks the menu to do beyond changing the selection. */
export type HoloAction =
  | import("../../shared/vehicles/msgs").RoverClientMsg
  | { t: "replay"; nexusId: number }
  | { t: "blueprint"; bp?: import("../../shared/blueprints/blueprint").Blueprint }
  | { t: "craft"; recipe: string; count: number }
  | { t: "cancel"; slot: number }
  /** `count`: how many a transfer moves (the lot picked: all that fits when left out). */
  | {
      t: "machine";
      id: number;
      op: MachineOp;
      item?: ItemId;
      count?: number;
      recipe?: string;
      port?: number;
      rule?: FilterRule;
    }
  | { t: "place"; item: ItemId }
  /** Start running cable (from a machine, or pick both ends in the world). */
  | { t: "wire"; from: number | null }
  | { t: "unwire"; cable: number }
  /** Start laying belt (from a machine's output port, or pick the start in the world). */
  | { t: "lay"; from: number | null; port: number | null; tier?: BeltTier }
  | { t: "unbelt"; belt: number }
  /** Start laying water pipe (from a pump, turbine or support, or pick the start in the world). */
  | { t: "pipe"; from: number | null; grade?: import("../../shared/hydraulics/lines").Grade }
  | { t: "unpipe"; pipe: number }
  /** Start laying railway track (from a station or pillar, or pick the start in the world). */
  | { t: "track"; from: number | null }
  /** Wear a gear item from the inventory, or take off what a slot holds. */
  | { t: "equip"; item: ItemId }
  | { t: "unequip"; slot: GearSlot }
  /** Ping a spot for everyone (from the map). */
  | { t: "mark"; x: number; y: number; z: number }
  /** Make a technology the room's active research. */
  | { t: "research"; tech: TechId }
  /** Hand the phase cargo over at a nexus, or seal and launch the phase from it. */
  | Exclude<CampaignClientMsg, { t: "scanned" }>
  /** A Stratic Core into or out of a machine. */
  | { t: "overclock"; id: number; op: "insert" | "remove" }
  /** A drone port's settings, or its drone put on or taken off its pad. */
  | DroneClientMsg
  /** A train station's mode or line, or its train deployed or taken back. */
  | Extract<TrainClientMsg, { t: "train" }>
  | import("../../shared/gravity/msgs").GravityClientMsg
  /** Copy a machine's settings to the suit's clipboard, or paste them on it (client side: quick/machineConfig). */
  /** The logic pieces' settings, a sign's text (typed in a prompt), roboports, robot jobs and personal requests. */
  | import("../../shared/logic/msgs").LogicClientMsg
  | import("../../shared/robots/msgs").RobotClientMsg
  | { t: "signText"; id: number; text: string }
  | { t: "copyConfig"; id: number }
  | { t: "pasteConfig"; id: number }
  | null;

export interface Page {
  draw(c: HoloContext): void;
  click(id: string, c: HoloContext): HoloAction;
  /** Every frame while open, before clicks. */
  pointer?(c: HoloContext, p: HoloPointer): PointerResult;
  /** The footer's hint, in place of the default one. */
  hint?: string;
}
