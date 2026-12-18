import { machineRole } from "../../shared/codex/machineRoles";
import { diagnosis } from "../../shared/control/status";
import { MACHINES } from "../../shared/data/machines";
import { limit } from "../../shared/hydraulics/lines";
import { t } from "../../shared/i18n/t";
import type { MachineState, PipeState } from "../../shared/net/protocol";
import { speedMult } from "../../shared/overclock/overclock";
import type { Pipes } from "./Pipes";

/** Compare installed outlets with rated production, independent of temporary demand. */
export function pumpHint(m: MachineState, lines: readonly PipeState[]) {
  const def = MACHINES[m.type];
  const max = Math.round(def.rate * 60 * speedMult(m));
  const out = lines.reduce((sum, p) => sum + limit(p.grade) * 60, 0);
  if (out >= max) return;
  if (!out) return t("status.pumpConnect", { max });
  const grade = ([2, 3, 4] as const).find((g) => limit(g) * 60 >= max);
  const fix = grade && lines.length < def.pipeLinks ? t("status.pumpUpgrade", { grade }) : t("status.pumpExpand");
  return `${t("status.pumpLimit", { out, max })} · ${fix}`;
}

export function machineHint(m: MachineState, pipes: Pick<Pipes, "of">) {
  const issue = diagnosis(m);
  if (m.type.startsWith("pump") && (!issue || issue === t("status.outputFull"))) {
    const hint = pumpHint(m, pipes.of(m.id));
    if (hint) return hint;
  }
  return issue ?? machineRole(m.type);
}
