import { MACHINES } from "../../shared/data/machines";
import { t as op } from "../../shared/i18n/t";
import type { Issue, Signal } from "../../shared/operator/diagnostics";
import { speedMult } from "../../shared/overclock/overclock";
export const colors = {
  run: "#6dffb0",
  fault: "#ff5964",
  full: "#ff9239",
  input: "#ffdb53",
  idle: "#53baff",
  setup: "#ffffff",
  off: "#8c929c",
  pipe: "#64eeff",
};
export const icons = { run: "▶", fault: "!", full: "■", input: "▼", idle: "●", setup: "?", off: "Ⅱ", pipe: "≈" };
export function label(id: Signal) {
  return {
    run: op("operator.runningLabel"),
    fault: op("operator.fault"),
    full: op("operator.outputFull"),
    input: op("operator.missingInput"),
    idle: op("operator.idle"),
    setup: op("operator.setUp"),
    off: op("operator.paused"),
  }[id];
}
export function explain(i: Issue) {
  if (i.limit)
    return op("operator.pipeCap", { cap: i.limit, max: Math.round(MACHINES[i.m.type].rate * 60 * speedMult(i.m)) });
  if (i.via) return `${i.why} · ${op("operator.check")} ${MACHINES[i.via.type].name} #${i.via.id}`;
  const fix =
    i.state === "full"
      ? op("operator.clearOutput")
      : i.state === "setup"
        ? op("operator.selectRecipeWithE")
        : i.state === "input"
          ? op("operator.checkSupply")
          : op("operator.inspectWithE");
  return `${i.why} · ${fix}`;
}
