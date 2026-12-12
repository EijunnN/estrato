import { altUnlocked } from "../../shared/capsules/alts";
import type { CapsuleState } from "../../shared/capsules/capsule";
import type { MachineState } from "../../shared/net/protocol";
import type { Requests, RobotJob } from "../../shared/robots/robots";
import { C, type HoloUI } from "../holo/HoloUI";

/**
 * The room's v24 state as pages, displays and the world read it (one per session, like the suit's clipboard): the
 * alternative recipes the colony has, each capsule's progress, robot jobs under way and this player's requests.
 * client/frontier/Frontier.ts keeps it up to date from the network.
 */
export const frontier = {
  alts: new Set<string>(),
  capsules: new Map<number, CapsuleState>(),
  jobs: [] as RobotJob[],
  requests: [] as Requests,
  /** A placed machine by id (signs name what they read). */
  machine: (_id: number): MachineState | undefined => undefined,
};

/** May this recipe be picked? (Alternative ones only once a capsule gave them, or in a sandbox room.) */
export const altOpen = (id: string, sandbox: boolean) => altUnlocked(id, frontier.alts, sandbox);

/** The amber ALT tag on the corner of an alternative recipe's button (grey while the colony lacks it). */
export function altBadge(ui: HoloUI, x: number, y: number, w: number, open: boolean) {
  ui.fill(x + w - 38, y - 5, 38, 15, open ? C.amber : "rgba(150,170,180,0.75)");
  ui.text("ALT", x + w - 19, y + 3, { size: 11, bold: true, align: "center", color: "#02131a" });
}
