import type { PrecisionMsg } from "../../shared/build/msgs";
import { compatible } from "../../shared/build/swap";
import { BUILD_REACH } from "../../shared/data/machines";
import { isStructureType } from "../../shared/data/structures";
import { t } from "../../shared/i18n/t";
import type { ClientMsg } from "../../shared/net/protocol";
import type { BuildDeps, BuildSystem } from "../machines/BuildSystem";
import type { ServerPlayer } from "../state/players";
import { insertRouter } from "./InlineSplit";
import { dismantle } from "./MassDismantle";
export const precision = (m: ClientMsg): m is PrecisionMsg =>
  m.t === "structure_swap" || m.t === "build_inline" || m.t === "mass_dismantle";
export function execute(b: BuildSystem, d: BuildDeps, p: ServerPlayer, m: PrecisionMsg) {
  if (m.t === "mass_dismantle") return dismantle(b, d, p, m.targets);
  if (m.t === "build_inline") return insertRouter(b, d, p, m);
  const s = b.structures.all.get(m.id),
    type = m.type;
  if (!s || !isStructureType(type) || !compatible(s.type, type)) return t("works.incompatible");
  if (Math.hypot(p.state.x - s.x, p.state.y - s.y, p.state.z - s.z) > BUILD_REACH + 4) return t("rules.tooFar");
  if (!p.inventory[type] || !d.fits(p, [[s.type, 1]])) return t("works.pieceOrRoom");
  p.inventory[type]!--;
  p.inventory[s.type] = (p.inventory[s.type] ?? 0) + 1;
  b.structures.all.set(s.id, { ...s, type });
  d.broadcast({ t: "structures", list: [{ ...s, type }] });
  d.syncInventory(p);
}
