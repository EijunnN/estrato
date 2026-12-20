import { limit } from "../../../shared/hydraulics/lines";
import { t } from "../../../shared/i18n/t";
import type { PipeState } from "../../../shared/net/protocol";
import type { Input } from "../../core/Input";
import type { NetClient } from "../../net/NetClient";
import type { PipeMode } from "../PipeMode";
import { upgradeLabel } from "../upgrade";
export function takeUp(mode: PipeMode, input: Input, p: PipeState | null | undefined, net: NetClient): boolean {
  if (!p) return false;
  const upgrade = mode.grade > (p.grade ?? 1);
  const label = upgrade
    ? upgradeLabel(p, mode.grade)
    : `Mk.${p.grade ?? 1} · ${Math.round(p.flow * 60)}/${limit(p.grade) * 60} L/min · ${t("fieldMore.ppRemove", { n: p.cost })}`;
  mode.prompt = { key: upgrade ? t("fieldUi.keyClick") : "E", label };
  if (upgrade && input.pressed("primary")) net.send({ t: "upgradePipe", pipe: p.id, grade: mode.grade });
  if (input.pressed("interact")) net.send({ t: "unpipe", pipe: p.id });
  return true;
}
