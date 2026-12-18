import { key, kinds, LIMIT, removal, type Site, type Target } from "../../shared/build/dismantle";
import type { ItemId } from "../../shared/data/items";
import { BUILD_REACH } from "../../shared/data/machines";
import { isRoof } from "../../shared/data/structures";
import { t } from "../../shared/i18n/t";
import { machineGroundY } from "../../shared/rules/placement";
import { machineOnTop, restsOn } from "../../shared/rules/structures";
import { CARRIES, carriesAnother } from "../../shared/stacking/stacks";
import { stairAnchored } from "../../shared/structures/stairs";
import type { BuildDeps, BuildSystem } from "../machines/BuildSystem";
import type { ServerPlayer } from "../state/players";

function near(s: Site, t: Target, p: ServerPlayer, d: BuildDeps) {
  const entity = s[t.kind].get(t.id);
  if (!entity) return false;
  const a = "x" in entity ? entity : s.machine.get("from" in entity ? entity.from : entity.a);
  const b = "x" in entity ? entity : s.machine.get("to" in entity ? entity.to : entity.b);
  if (!a || !b) return false;
  const y = (m: typeof a) => m.y ?? ("node" in m ? machineGroundY(m, d.world) : 0);
  const dx = b.x - a.x,
    dy = y(b) - y(a),
    dz = b.z - a.z;
  const x = p.state.x - a.x,
    z = p.state.z - a.z,
    h = p.state.y - y(a);
  const f = Math.max(0, Math.min(1, (x * dx + z * dz + h * dy) / (dx * dx + dy * dy + dz * dz || 1)));
  return Math.hypot(x - f * dx, h - f * dy, z - f * dz) <= BUILD_REACH + 16;
}
/** Everything a room has built, by kind. */
export const siteOf = (b: BuildSystem): Site => ({
  machine: b.machines.all,
  structure: b.structures.all,
  cable: b.machines.cables,
  belt: b.belts.all,
  pipe: b.pipes.all,
  rail: b.railway.rails.all,
});
/** Why a selection from the network is no selection at all (a player's reach is checked apart: `reachable`). */
export const badTargets = (targets: Target[]) =>
  !Array.isArray(targets) ||
  !targets.length ||
  targets.length > LIMIT ||
  targets.some((t) => !t || !kinds.includes(t.kind) || !Number.isSafeInteger(t.id)) ||
  new Set(targets.map(key)).size !== targets.length;
export const reachable = (b: BuildSystem, d: BuildDeps, p: ServerPlayer, targets: Target[]) =>
  targets.every((t) => near(siteOf(b), t, p, d));
/** What taking `targets` down removes and gives back, or why they cannot go now. */
export function planRemoval(b: BuildSystem, d: BuildDeps, targets: Target[]) {
  const s = siteOf(b);
  if (targets.some((t) => !s[t.kind].has(t.id))) return t("works.farOrMissing");
  const plan = removal(s, targets, d.world);
  const { ids, structures } = plan;
  const keep = [...s.machine.values()].filter((m) => !ids.machine.has(m.id));
  const left = [...s.structure.values()].filter((v) => !ids.structure.has(v.id));
  for (const id of ids.rail) if (b.railway.trains.onRail(id)) return t("works.trainOnRail");
  for (const id of ids.machine) {
    const reason = b.drones.busy(id) ?? b.railway.busy(id) ?? d.busy?.(id);
    if (reason) return reason;
    if (carriesAnother(s.machine.get(id)!, keep, d.world)) return CARRIES();
  }
  for (const floor of structures) {
    if (keep.some((m) => machineOnTop(floor, m))) return t("works.machineOnTop");
    for (const o of left)
      if (
        restsOn(o, floor) &&
        !(o.type === "stairs" && stairAnchored(o, left)) &&
        !(isRoof(o.type) && left.some((other) => restsOn(o, other)))
      )
        return t("works.holdsOther");
  }
  return plan;
}
/** Take down what `planRemoval` listed (every check has passed): the room is told piece by piece. */
export function applyRemoval(b: BuildSystem, d: BuildDeps, { ids, structures }: ReturnType<typeof removal>) {
  for (const id of ids.cable) b.machines.removeCable(id);
  if (ids.cable.size) d.broadcast({ t: "uncable", ids: [...ids.cable] });
  for (const id of ids.belt) b.belts.remove(id);
  if (ids.belt.size) d.broadcast({ t: "unbelt", ids: [...ids.belt] });
  for (const id of ids.pipe) b.pipes.remove(id);
  if (ids.pipe.size) d.broadcast({ t: "unpipe", ids: [...ids.pipe] });
  for (const id of ids.rail) b.railway.rails.remove(id);
  if (ids.rail.size) d.broadcast({ t: "unrail", ids: [...ids.rail] });
  for (const id of ids.machine) {
    b.machines.remove(id);
    d.broadcast({ t: "unmachine", id });
  }
  for (const { id } of structures) {
    b.structures.all.delete(id);
    d.broadcast({ t: "unstructure", id });
  }
}
export function dismantle(b: BuildSystem, d: BuildDeps, p: ServerPlayer, targets: Target[]) {
  if (badTargets(targets)) return t("works.badSelection");
  if (!reachable(b, d, p, targets)) return t("works.farOrMissing");
  const plan = planRemoval(b, d, targets);
  if (typeof plan === "string") return plan;
  const back = Object.entries(plan.refund) as [ItemId, number][];
  if (!d.fits(p, back)) return t("works.fullBatch");
  // Synchronous commit. All dependency and capacity checks have completed.
  applyRemoval(b, d, plan);
  for (const [i, n] of back) p.inventory[i] = (p.inventory[i] ?? 0) + n;
  d.syncInventory(p);
}
