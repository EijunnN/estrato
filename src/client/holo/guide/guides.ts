import type { TechId } from "../../../shared/data/tech";
import { type MsgKey, t } from "../../../shared/i18n/t";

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

/** The texts are getters: each read gives the active language (never a string frozen at load). */
export interface Guide {
  anim: GuideAnim;
  title: string;
  /** Phase and system, e.g. "FASE 1 · ENERGÍA". */
  tag: string;
  /** Unlocking it marks the guide NEW until it is read (none: known from the start). */
  tech?: TechId;
  /** Function, how to set it up, why it matters. */
  what: string;
  how: string;
  why: string;
}

const say = (key: MsgKey) => t(key as never);

/** Guide number `n`: its texts are the dictionary's `holoGuide.g<n>Title / What / How / Why`, read when used. */
function guide(anim: GuideAnim, n: number, tag: MsgKey, tech?: TechId): Guide {
  const key = (part: string) => `holoGuide.g${n}${part}` as MsgKey;
  return {
    anim,
    tech,
    get title() {
      return say(key("Title"));
    },
    get tag() {
      return say(tag);
    },
    get what() {
      return say(key("What"));
    },
    get how() {
      return say(key("How"));
    },
    get why() {
      return say(key("Why"));
    },
  };
}

/** The GUÍA page's 11 tactical guides, in the order a colony meets them. */
export const GUIDES: readonly Guide[] = [
  guide("power", 1, "holoGuide.tagP1Power"),
  guide("belts", 2, "holoGuide.tagP1Logi", "logistics"),
  guide("routers", 3, "holoGuide.tagP1Logi", "distribution"),
  guide("floors", 4, "holoGuide.tagP2Build", "architecture"),
  guide("steam", 5, "holoGuide.tagP2Fluid", "steam"),
  guide("gas", 6, "holoGuide.tagP2Gas", "refining"),
  guide("solar", 7, "holoGuide.tagP2Power", "solar_power"),
  guide("zipline", 8, "holoGuide.tagP3Power", "high_voltage"),
  guide("drones", 9, "holoGuide.tagP3Logi", "drones"),
  guide("trains", 10, "holoGuide.tagP3Logi", "trains"),
  guide("orbital", 11, "holoGuide.tagP4Orbit", "manufacturing"),
];
