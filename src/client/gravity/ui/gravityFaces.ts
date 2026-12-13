import { diagnosis } from "../../../shared/control/status";
import { ITEMS } from "../../../shared/data/items";
import { MACHINES } from "../../../shared/data/machines";
import { COUPLER, fieldMode, fieldReach } from "../../../shared/gravity/fields";
import { forgeRecipe } from "../../../shared/gravity/forge";
import type { MachineState } from "../../../shared/net/protocol";
import { C } from "../../holo/HoloUI";
import type { MachineLook } from "../../machines/MachineView";
import type { ScreenFace, Tone } from "../../machines/machineStatus";

const units = (m: MachineState) => Object.values(m.items).reduce((n, v) => n + (v ?? 0), 0);
const SHORT = ["NORMAL", "REDUCIDA", "CASI CERO", "SUSTENTACIÓN"];

/** What a G6 machine is doing, in a word and a tone (its display, its page's header). */
function state(m: MachineState): [Tone, string] {
  if (m.adrift) return ["off", "BLOQUEO DE EMERGENCIA"];
  if (m.type === "gravity_field" && !(m.field ?? 0)) return ["warn", "CAMPO APAGADO"];
  if (m.type === "grav_coupler" && m.droneMode === "receive") return ["ok", "RECIBIENDO"];
  if (m.type === "hover_pad" && !m.working && m.powered) return ["ok", "LIBRE"];
  if (!m.powered) return ["off", "SIN RED"];
  if (!m.working)
    return ["warn", m.type === "grav_coupler" ? (m.partner == null ? "SIN ENLACE" : "EN ESPERA") : "EN ESPERA"];
  const DOING: Partial<Record<string, string>> = {
    graviton_synth: "SINTETIZANDO",
    field_forge: "FORJANDO",
    gravity_field: "CAMPO ACTIVO",
    grav_coupler: "TRANSFIRIENDO",
    grav_anchor: "SOSTENIENDO",
    grav_lift: "COLUMNA ACTIVA",
    hover_pad: "CARGANDO HOVER",
  };
  return ["ok", DOING[m.type] ?? "ACTIVO"];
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
  const why = low ? `Energía al ${Math.round(power * 100)} %` : (diagnosis(m) ?? "");
  if (m.type === "gravity_field")
    return {
      ...base,
      big: SHORT[m.field ?? 0] ?? "NORMAL",
      side: `${fieldReach(m)} m`,
      bar: m.working ? 1 : 0,
      note: `${Math.round(fieldMode(m).gravity * 100)} % de gravedad`,
    };
  if (m.type === "grav_coupler")
    return {
      ...base,
      big: `CANAL ${m.channel ?? 1}`,
      side: m.droneMode === "receive" ? "RX" : "TX",
      bar: units(m) / MACHINES.grav_coupler.capacity,
      note:
        m.droneMode === "receive"
          ? `${m.stored} entregados`
          : m.partner == null
            ? `Sin receptor a ${COUPLER.RANGE} m`
            : why,
    };
  if (m.type !== "graviton_synth" && m.type !== "field_forge") return null;
  const out = m.type === "graviton_synth" ? "graviton" : forgeRecipe(m.recipe)?.id;
  return {
    ...base,
    big: out ? ITEMS[out].short.toUpperCase() : "SIN PIEZA",
    side: out ? `${m.output[out] ?? 0}` : "",
    bar: m.progress,
    note: why || `${Math.round(m.progress * 100)} %`,
  };
}
