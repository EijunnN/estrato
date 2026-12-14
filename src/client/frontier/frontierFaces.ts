import { MACHINES, type MachineType } from "../../shared/data/machines";
import { t } from "../../shared/i18n/t";
import { unitOf } from "../../shared/logic/logic";
import type { MachineState } from "../../shared/net/protocol";
import { botsOf, ROBOTS } from "../../shared/robots/robots";
import type { MachineLook } from "../machines/MachineView";
import type { ScreenFace, Tone } from "../machines/machineStatus";
import { frontier } from "./frontierState";

export const FRONTIER_TYPES: ReadonlySet<MachineType> = new Set([
  ...(["logic_sensor", "power_switch", "sign_panel", "roboport"] as const),
]);

/**
 * How the v24 machines show on their models. A sensor's lamp is green while its condition holds, amber while it
 * reads something, red with nothing to read; a switch's is green closed and red open (`fill` 1: its lever is down).
 */
export function frontierLook(m: MachineState): MachineLook {
  if (m.type === "logic_sensor") return { working: !!m.signal, powered: m.reading !== undefined, fill: 0, load: 0 };
  if (m.type === "power_switch") return { working: !m.open, powered: !m.open, fill: m.open ? 1 : 0, load: 0 };
  if (m.type === "sign_panel") return { working: true, powered: true, fill: 0, load: 0 };
  return { working: m.working, powered: m.powered, fill: botsOf(m) / MACHINES.roboport.capacity, load: m.load };
}

/** The two lines of a LED sign: the team's text, and with `metric` what the machine next to it holds. */
export function signLines(m: MachineState): [string, string] {
  const text = (m.text ?? "").toUpperCase();
  if (!m.logic?.metric) return [text || t("plantMore.ledPanel"), ""];
  const target = m.link === undefined ? undefined : frontier.machine(m.link);
  const title = text || (target ? MACHINES[target.type].name.toUpperCase() : t("plantMore.noReading"));
  return [title, m.reading === undefined ? "- - -" : `${Math.round(m.reading)} ${unitOf(m.logic, target)}`];
}

/** Jobs a tower's bots work on, and how far along the first one is (0..1). */
export function towerJobs(id: number) {
  const jobs = frontier.jobs.filter((j) => j.tower === id);
  const first = jobs[0];
  const share = first?.pieces.length ? (first.done.length + first.failed.length) / first.pieces.length : 0;
  return { jobs, first, share };
}

/** What a sign or a roboport shows (MachineScreen draws a sign as LED text: `big` over `note`). */
export function frontierFace(m: MachineState): ScreenFace | null {
  if (m.type === "sign_panel") {
    const [big, note] = signLines(m);
    const tone: Tone = m.signal ? "off" : m.logic?.metric && m.reading === undefined ? "warn" : "ok";
    return { tone, status: "", big, side: "", bar: 0, note, rows: [] };
  }
  if (m.type !== "roboport") return null;
  const bots = botsOf(m);
  const { jobs, first, share } = towerJobs(m.id);
  const state: [Tone, string] =
    bots === 0
      ? ["warn", t("plantMore.noBots")]
      : !m.powered
        ? ["off", t("plantMore.noGrid")]
        : !m.working
          ? ["warn", t("plantMore.paused")]
          : jobs.length
            ? ["ok", first?.mode === "dismantle" ? t("plantMore.dismantling") : t("plantMore.working")]
            : ["ok", t("plantMore.ready")];
  return {
    ...{ tone: state[0], status: state[1], big: t("plantMore.botsBig", { n: bots, cap: MACHINES.roboport.capacity }) },
    ...{ side: jobs.length ? `${Math.round(share * 100)} %` : "", bar: share, rows: [] },
    note: first ? first.name : t("plantMore.range", { r: ROBOTS.RANGE }),
  };
}
