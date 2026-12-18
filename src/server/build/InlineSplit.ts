import { isRouter, redistribute, splitPlan } from "../../shared/build/inlineSplit";
import type { PrecisionMsg } from "../../shared/build/msgs";
import { BELT_ITEM, beltTier } from "../../shared/data/ports";
import { techDone } from "../../shared/data/tech";
import { t } from "../../shared/i18n/t";
import { obstructions } from "../belts/obstructions";
import type { BuildDeps, BuildSystem } from "../machines/BuildSystem";
import type { ServerPlayer } from "../state/players";
export function insertRouter(
  build: BuildSystem,
  d: BuildDeps,
  p: ServerPlayer,
  { type, beltId, at }: Extract<PrecisionMsg, { t: "build_inline" }>,
) {
  const { machines, belts, trees, structures } = build;
  const b = belts.all.get(beltId);
  if (!b || !isRouter(type)) return t("works.badRouter");
  if (!p.inventory[type]) return t("works.needKit");
  const tech = d.research?.state;
  if (tech && !techDone(tech, type === "smart_splitter" ? "advanced_logistics" : "distribution"))
    return t("works.researchTech");
  const plan = splitPlan(
    {
      world: d.world,
      machines: machines.all,
      blocked: obstructions(d.world, machines.all, belts.all, b.id),
      structures: structures.all.values(),
      from: p.state,
      felled: (id) => trees.felled.has(id),
    },
    b,
    type,
    at,
  );
  if (typeof plan === "string") return plan;
  const { mid, first, last, delta } = plan;
  const item = BELT_ITEM[beltTier(b.tier)];
  if ((p.inventory[item] ?? 0) < delta) return t("works.needBeltPieces");
  if (delta < 0 && !d.fits(p, [[item, -delta]])) return t("works.surplusBelt");
  const m = machines.add(type, mid.x, mid.z, mid.rot, p.info.hue, null);
  if (mid.y !== undefined) m.y = mid.y;
  p.inventory[type]!--;
  p.inventory[item] = (p.inventory[item] ?? 0) - delta;
  belts.remove(b.id);
  const add = ({ from, to, fromPort, toPort, path, cost }: typeof first) => {
    const ends = { from: from === -1 ? m.id : from, to: to === -1 ? m.id : to, fromPort, toPort };
    return belts.all.get(belts.add(ends, path.length, cost, beltTier(b.tier), b.style).id)!;
  };
  const a = add(first),
    z = add(last);
  redistribute(b, a, z, at);
  d.broadcast({ t: "unbelt", ids: [b.id] });
  d.broadcast({ t: "machines", list: [m] });
  d.broadcast({ t: "belts", list: [a, z] });
  d.syncInventory(p);
}
