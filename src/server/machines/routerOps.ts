import { DEFAULT_FILTERS, type Filters, isFilterRule } from "../../shared/data/ports";
import { t } from "../../shared/i18n/t";
import type { MachineState } from "../../shared/net/protocol";

/**
 * Settings players change on belt pieces from their wrist-menu page (all of it unchecked, from the network): a
 * smart splitter's rule per output ("filter": `port` 0..2, `rule`), and which way a lift runs ("reverse", only while
 * no belt ends on it, since the belts were laid for the old way). True if it changed, a reason if refused.
 */
export function routerOp(m: MachineState, op: string, port: unknown, rule: unknown, belts: number): boolean | string {
  if (op === "filter") {
    if (m.type !== "smart_splitter" || !Number.isInteger(port) || !isFilterRule(rule)) return false;
    const i = port as number;
    if (i < 0 || i > 2) return false;
    const filters: Filters = [...(m.filters ?? DEFAULT_FILTERS)];
    if (filters[i] === rule) return false;
    filters[i] = rule;
    m.filters = filters;
    return true;
  }
  if (op !== "reverse" || m.type !== "lift") return false;
  if (belts > 0) return t("works.removeBelts");
  m.reversed = !m.reversed;
  return true;
}

/** Pause or resume: a paused machine keeps what it holds (and a cycle under way) until it runs again. */
export function toggleStandby(m: MachineState): true {
  m.standby = !m.standby;
  if (!m.standby) delete m.standby;
  return true;
}
