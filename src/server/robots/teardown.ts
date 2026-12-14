import { key, type Target } from "../../shared/build/dismantle";
import { t } from "../../shared/i18n/t";
import type { Inventory } from "../../shared/net/protocol";
import type { JobPiece, RobotJob } from "../../shared/robots/robots";
import { machineGroundY } from "../../shared/rules/placement";
import { applyRemoval, planRemoval, siteOf } from "../build/MassDismantle";
import type { BuildDeps, BuildSystem } from "../machines/BuildSystem";
import type { ServerJob, Spec } from "./jobs";

/** A job as it is sent: a takedown has no blueprint to be named after, so it is named in the reader's language. */
export const shown = (view: RobotJob): RobotJob =>
  view.mode === "dismantle" ? { ...view, name: t("plant.robotTeardown") } : view;

/** Links go first, then machines, then building pieces from the top down. */
const RANK = { cable: 0, belt: 0, pipe: 0, rail: 0, machine: 1, structure: 2 } as const;

/** Where a bot goes to take `t` down (undefined: it is not there). */
function spot(b: BuildSystem, d: BuildDeps, t: Target): JobPiece | undefined {
  const s = siteOf(b);
  const e = s[t.kind].get(t.id);
  if (!e) return undefined;
  const at = (id: number) => {
    const m = s.machine.get(id);
    return m && { x: m.x, y: machineGroundY(m, d.world) + 1.2, z: m.z };
  };
  if ("x" in e) {
    const y = "node" in e ? machineGroundY(e, d.world) : e.y;
    return { k: "x", type: e.type, x: e.x, y, z: e.z, rot: e.rot };
  }
  const [a, z] = "from" in e ? [at(e.from), at(e.to)] : [at(e.a), at(e.b)];
  if (!a || !z) return undefined;
  return { k: "x", type: t.kind, x: (a.x + z.x) / 2, y: (a.y + z.y) / 2, z: (a.z + z.z) / 2, rot: 0 };
}

/** A job that takes `targets` down one by one (those no longer there are left out). */
export function teardownJob(
  b: BuildSystem,
  d: BuildDeps,
  id: number,
  tower: number,
  by: string,
  targets: Target[],
): ServerJob {
  const rows = targets
    .map((target) => ({ target, piece: spot(b, d, target) }))
    .filter((r): r is { target: Target; piece: JobPiece } => !!r.piece)
    .sort((p, q) => RANK[p.target.kind] - RANK[q.target.kind] || q.piece.y - p.piece.y);
  const tiers = [...new Set(rows.filter((r) => r.target.kind === "structure").map((r) => Math.round(r.piece.y * 10)))];
  tiers.sort((a, z) => z - a);
  const specs = rows.map(({ target, piece }): Spec => {
    const rank = RANK[target.kind] + (target.kind === "structure" ? tiers.indexOf(Math.round(piece.y * 10)) : 0);
    return { k: "x", rank, target };
  });
  const view: RobotJob = {
    id,
    tower,
    by,
    name: "",
    mode: "dismantle",
    done: [],
    failed: [],
    pieces: rows.map((r) => r.piece),
  };
  return { view, hue: 0, held: {}, specs, costs: specs.map(() => ({})), real: [] };
}

/**
 * Take one target down for good (with whatever hangs on it: a machine's belts, pipes and cables, bare supports):
 * what it gives back, or null when it cannot go now (something stands on it, a train on its rail, it is gone).
 */
export function takeDown(b: BuildSystem, d: BuildDeps, target: Target): Inventory | null {
  const plan = planRemoval(b, d, [target]);
  if (typeof plan === "string") return null;
  applyRemoval(b, d, plan);
  return plan.refund;
}

/** True if another job already works on one of these. */
export const overlaps = (jobs: Iterable<ServerJob>, targets: Target[]) => {
  const mine = new Set(targets.map(key));
  for (const j of jobs) for (const s of j.specs) if (s.k === "x" && mine.has(key(s.target))) return true;
  return false;
};
