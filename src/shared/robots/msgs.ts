import type { Target } from "../build/dismantle";
import type { Requests, RobotJob } from "./robots";

export type RobotClientMsg =
  /** Call a job off: what is built stays, the rest of its materials go back to the storages. */
  | { t: "robot_cancel"; id: number }
  /** Personal logistics: "keep me this many of each". */
  | { t: "robot_requests"; list: Requests }
  /** Load a bot into tower `id`, take one out, or collect what jobs left in its buffer. */
  | { t: "robot_bots"; id: number; op: "add" | "remove" | "collect" }
  /** Take these down with bots, into the storages of the zone (as mass_dismantle, but nothing goes to the player). */
  | { t: "robot_dismantle"; targets: Target[] };

export type RobotServerMsg =
  | { t: "robot_jobs"; list: RobotJob[] }
  /** A piece of a job is in place (or could not be: `ok` false). */
  | { t: "robot_piece"; job: number; piece: number; ok: boolean }
  | { t: "robot_end"; job: number; reason?: string }
  /**
   * Bot `bot` of tower `tower` flies to (x, y, z) in `secs` and works there `work` s (welding, or handing cargo to
   * player `to`): what clients animate.
   */
  | {
      t: "robot_fly";
      tower: number;
      bot: number;
      x: number;
      y: number;
      z: number;
      secs: number;
      work: number;
      to?: number;
    }
  | { t: "robot_requests"; list: Requests }
  | { t: "robot_result"; ok: boolean; reason?: string; job?: number };
