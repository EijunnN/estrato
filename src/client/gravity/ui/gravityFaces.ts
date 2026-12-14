import { diagnosis } from "../../../shared/control/status";
import { ITEMS } from "../../../shared/data/items";
import { MACHINES } from "../../../shared/data/machines";
import { COUPLER, fieldMode, fieldReach } from "../../../shared/gravity/fields";
import { forgeRecipe } from "../../../shared/gravity/forge";
import { t } from "../../../shared/i18n/t";
import type { MachineState } from "../../../shared/net/protocol";
import { C } from "../../holo/HoloUI";
import type { MachineLook } from "../../machines/MachineView";
import type { ScreenFace, Tone } from "../../machines/machineStatus";

const units = (m: MachineState) => Object.values(m.items).reduce((n, v) => n + (v ?? 0), 0);
const SHORT = ["gravUi.modeNormal", "gravUi.modeReduced", "gravUi.modeNearZero", "gravUi.modeLift"] as const;

/** What a G6 machine is doing, in a word and a tone (its display, its page's header). */
function state(m: MachineState): [Tone, string] {
  if (m.adrift) return ["off", t("gravUi.adrift")];
  if (m.type === "gravity_field" && !(m.field ?? 0)) return ["warn", t("gravUi.fieldIsOff")];
  if (m.type === "grav_coupler" && m.droneMode === "receive") return ["ok", t("gravUi.receiving")];
  if (m.type === "hover_pad" && !m.working && m.powered) return ["ok", t("gravUi.free")];
  if (!m.powered) return ["off", t("gravUi.noGrid")];
  if (!m.working)
    return ["warn", m.type === "grav_coupler" && m.partner == null ? t("gravUi.noLink") : t("gravUi.standby")];
  const DOING: Partial<
    Record<
      string,
      | "gravUi.synth"
      | "gravUi.forging"
      | "gravUi.fieldActive"
      | "gravUi.transferring"
      | "gravUi.holding"
      | "gravUi.columnActive"
      | "gravUi.hoverCharging"
    >
  > = {
    graviton_synth: "gravUi.synth",
    field_forge: "gravUi.forging",
    gravity_field: "gravUi.fieldActive",
    grav_coupler: "gravUi.transferring",
    grav_anchor: "gravUi.holding",
    grav_lift: "gravUi.columnActive",
    hover_pad: "gravUi.hoverCharging",
  };
  return ["ok", t(DOING[m.type] ?? "gravUi.active")];
}

export function gravityHeader(m: MachineState): [string, string] {
  const [tone, text] = state(m);
  return [text, tone === "ok" ? C.ok : tone === "warn" ? C.amber : C.bad];
}

/** Lamps and glow: a field or an anchor glows by how hard it works, a coupler by what it holds. */
export function gravityLook(m: MachineState): MachineLook {
  const cap = MACHINES[m.type].capacity || 1;
  const fill =
    m.type === "grav_coupler" ? units(m) / cap : Object.values(m.output).reduce((n, v) => n + (v ?? 0), 0) / cap;
  return { working: m.working && !m.adrift, powered: m.powered, fill, load: m.span ?? (m.working ? 1 : 0) };
}

export function gravityFace(m: MachineState, power: number): ScreenFace | null {
  const [tone, status] = state(m);
  const low = m.working && power < 0.99;
  const base = { tone: low ? ("warn" as const) : tone, status, rows: [] };
  const why = low ? t("gravUi.powerAt", { pct: Math.round(power * 100) }) : (diagnosis(m) ?? "");
  if (m.type === "gravity_field")
    return {
      ...base,
      big: t(SHORT[m.field ?? 0] ?? "gravUi.modeNormal"),
      side: `${fieldReach(m)} m`,
      bar: m.working ? 1 : 0,
      note: t("gravUi.gravityPct", { pct: Math.round(fieldMode(m).gravity * 100) }),
    };
  if (m.type === "grav_coupler")
    return {
      ...base,
      big: t("gravUi.channel", { n: m.channel ?? 1 }),
      side: m.droneMode === "receive" ? "RX" : "TX",
      bar: units(m) / MACHINES.grav_coupler.capacity,
      note:
        m.droneMode === "receive"
          ? t("gravUi.deliveredN", { n: m.stored })
          : m.partner == null
            ? t("gravUi.noReceiverAt", { range: COUPLER.RANGE })
            : why,
    };
  if (m.type !== "graviton_synth" && m.type !== "field_forge") return null;
  const out = m.type === "graviton_synth" ? "graviton" : forgeRecipe(m.recipe)?.id;
  return {
    ...base,
    big: out ? ITEMS[out].short.toUpperCase() : t("gravUi.noPart"),
    side: out ? `${m.output[out] ?? 0}` : "",
    bar: m.progress,
    note: why || `${Math.round(m.progress * 100)} %`,
  };
}
