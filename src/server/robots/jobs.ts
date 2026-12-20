import type { Blueprint } from "../../shared/blueprints/blueprint";
import type { planStamp } from "../../shared/blueprints/plan";
import type { Target } from "../../shared/build/dismantle";
import { MACHINES, type MachineType } from "../../shared/data/machines";
import { BELT_ITEM, type BeltTier, beltTier } from "../../shared/data/ports";
import { floorTop, type StructureType } from "../../shared/data/structures";
import { type Grade, pipeItem, type Slots } from "../../shared/hydraulics/lines";
import { sanitizeLogic, sanitizeText } from "../../shared/logic/logic";
import type { Inventory } from "../../shared/net/protocol";
import { fluidLookup } from "../../shared/refining/fluidNet";
import type { JobPiece, RobotJob } from "../../shared/robots/robots";
import type { RouteStyle } from "../../shared/routing/route";
import { checkBelt } from "../../shared/rules/belts";
import { checkPipe } from "../../shared/rules/pipes";
import { checkPlacement } from "../../shared/rules/placement";
import { snapStructure } from "../../shared/rules/structures";
import { linksOf } from "../../shared/rules/wiring";
import { isStackable } from "../../shared/stacking/stacks";
import { obstructions } from "../belts/obstructions";
import type { BuildDeps, BuildSystem } from "../machines/BuildSystem";

type At = { x: number; y: number; z: number; rot: number };
type Ends = { from: number; to: number; fromPort: number; toPort: number };
/** What a bot does for one piece: `rank` orders the work (every piece of a lower rank is settled first). */
export type Spec = { rank: number } & (
  | ({ k: "s"; type: StructureType } & At)
  | ({ k: "m"; i: number; type: MachineType; cfg: Record<string, unknown> } & At)
  | ({ k: "b"; length: number; cost: number; tier: BeltTier; style?: RouteStyle } & Ends)
  | ({ k: "p"; a: number; b: number; length: number; cost: number; style?: RouteStyle; grade?: Grade } & Slots)
  | { k: "c"; a: number; b: number; cost: number }
  | { k: "x"; target: Target }
);

/** A job as the server keeps (and saves) it: what clients see, the materials it holds and how to place each piece. */
export interface ServerJob {
  view: RobotJob;
  hue: number;
  /** Materials reserved from the storages and not yet built in (a dismantle holds nothing). */
  held: Inventory;
  specs: Spec[];
  /** What each piece is built from. */
  costs: Inventory[];
  /** Blueprint machine index → the machine built for it. */
  real: Array<[number, number]>;
}

const MACHINE_RANK = 1000;
const LINK_RANK = 2000;

/** The job that stamps blueprint `bp` as `plan` laid it out (already checked against the site and the storages). */
export function buildJob(
  id: number,
  tower: number,
  by: { name: string; hue: number },
  bp: Blueprint,
  plan: ReturnType<typeof planStamp>,
): ServerJob {
  const specs: Spec[] = [];
  const pieces: JobPiece[] = [];
  const costs: Inventory[] = [];
  const add = (spec: Spec, piece: JobPiece, cost: Inventory) => {
    specs.push(spec);
    pieces.push(piece);
    costs.push(cost);
  };
  const tiers = [...new Set(plan.structures.map((s) => Math.round(s.y * 10)))].sort((a, b) => a - b);
  for (const s of plan.structures) {
    const at = { x: s.x, y: s.y, z: s.z, rot: s.rot };
    add(
      { k: "s", rank: tiers.indexOf(Math.round(s.y * 10)), type: s.type, ...at },
      { k: "s", type: s.type, ...at },
      { [s.type]: 1 },
    );
  }
  for (const m of plan.machines) {
    const { type, dx, dy, dz, rot, ...cfg } = bp.machines[m.id] as Blueprint["machines"][number];
    const at = { x: m.x, y: m.y, z: m.z, rot: m.rot };
    add(
      { k: "m", rank: MACHINE_RANK, i: m.id, type, cfg, ...at },
      { k: "m", type, ...at },
      { [MACHINES[type].item]: 1 },
    );
  }
  const mid = (a: number, b: number): At => {
    const [p, q] = [plan.machines[a] as At, plan.machines[b] as At];
    return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 + 1.2, z: (p.z + q.z) / 2, rot: 0 };
  };
  for (const l of plan.belts) {
    const tier = beltTier(l.tier);
    const spec = { k: "b" as const, rank: LINK_RANK, from: l.from, to: l.to, fromPort: l.fromPort, toPort: l.toPort };
    add(
      { ...spec, length: l.length, cost: l.cost, tier, style: l.style },
      { k: "b", type: "belt", ...mid(l.from, l.to) },
      { [BELT_ITEM[tier]]: l.cost },
    );
  }
  for (const l of plan.pipes)
    add({ k: "p", rank: LINK_RANK, ...l }, { k: "p", type: "pipe", ...mid(l.a, l.b) }, { [pipeItem(l.grade)]: l.cost });
  for (const l of plan.cables)
    add(
      { k: "c", rank: LINK_RANK, a: l.a, b: l.b, cost: l.cost },
      { k: "c", type: "cable", ...mid(l.a, l.b) },
      { cable: l.cost },
    );
  const view: RobotJob = { id, tower, by: by.name, name: bp.name, mode: "build", pieces, done: [], failed: [] };
  return { view, hue: by.hue, held: { ...plan.cost }, specs, costs, real: [] };
}

export const settled = (job: ServerJob, i: number) => job.view.done.includes(i) || job.view.failed.includes(i);

/** May piece `i` be worked on now? Everything of a lower rank must be settled (in place, or given up). */
export const ready = (job: ServerJob, i: number) =>
  !settled(job, i) && job.specs.every((s, k) => s.rank >= (job.specs[i]?.rank ?? 0) || settled(job, k));

export const finished = (job: ServerJob) => job.view.done.length + job.view.failed.length >= job.specs.length;

/**
 * Would structure piece `i` stand right now where the plan put it? Slabs chain from one another, as when the plan was
 * laid: on uneven ground a slab finds its level only once a neighbor is in, so until then it waits (see dispatch).
 */
export function stands(b: BuildSystem, d: BuildDeps, job: ServerJob, i: number): boolean {
  const spec = job.specs[i];
  if (spec?.k !== "s") return true;
  const felled = (t: number) => b.trees.felled.has(t);
  const q = { ...spec, from: spec, structures: b.structures.all.values(), machines: b.machines.all.values(), felled };
  const at = snapStructure(d.world, { ...q, exact: true });
  return at.ok && Math.hypot(at.x - spec.x, at.y - spec.y, at.z - spec.z) <= 0.02;
}

/**
 * Put piece `i` of a build job in place, checked against the room as it is now (someone may have built in the way
 * since the job was ordered): true when it stands, false when it cannot (its materials stay in the job).
 */
export function place(b: BuildSystem, d: BuildDeps, job: ServerJob, i: number): boolean {
  const spec = job.specs[i];
  if (!spec || spec.k === "x") return false;
  const { machines, structures, belts, pipes, trees } = b;
  const felled = (t: number) => trees.felled.has(t);
  const real = (idx: number) => machines.all.get(new Map(job.real).get(idx) ?? -1);
  if (spec.k === "s") {
    if (!stands(b, d, job, i)) return false;
    d.broadcast({ t: "structures", list: [structures.insert({ id: 0, ...spec })] });
  } else if (spec.k === "m") {
    const floor = floorTop(structures.all.values(), spec.x, spec.z, spec.y);
    const rise = isStackable(spec.type) ? spec.y - (floor ?? d.world.height(spec.x, spec.z)) : 0;
    const q = { type: spec.type, x: spec.x, z: spec.z, aimY: spec.y, rise, from: spec, felled };
    const at = checkPlacement(d.world, { ...q, machines: machines.all.values(), structures: structures.all.values() });
    if (!at.ok || Math.abs((at.y ?? d.world.height(spec.x, spec.z)) - spec.y) > 0.05) return false;
    const m = machines.add(spec.type, spec.x, spec.z, spec.rot, job.hue, null);
    if (Math.abs(spec.y - d.world.height(spec.x, spec.z)) > 1e-6 || floor !== undefined) m.y = spec.y;
    const { logic, text, filters, ...cfg } = spec.cfg;
    Object.assign(m, cfg, Array.isArray(filters) ? { filters: [...filters] } : {});
    if (logic) m.logic = sanitizeLogic(m.type, logic);
    if (text !== undefined) m.text = sanitizeText(text);
    job.real.push([spec.i, m.id]);
    d.broadcast({ t: "machines", list: [m] });
  } else if (spec.k === "b") {
    const [from, to] = [real(spec.from), real(spec.to)];
    const used = (x: Ends) =>
      (x.from === from?.id && x.fromPort === spec.fromPort) || (x.to === to?.id && x.toPort === spec.toPort);
    if (!from || !to || [...belts.all.values()].some(used)) return false;
    const blocked = obstructions(d.world, machines.all, belts.all);
    const stock = { [BELT_ITEM[spec.tier]]: Infinity };
    if (!checkBelt(d.world, from, spec.fromPort, to, spec.toPort, [], stock, 0, spec.tier, spec.style, blocked).ok)
      return false;
    const ends = { from: from.id, to: to.id, fromPort: spec.fromPort, toPort: spec.toPort };
    d.broadcast({ t: "belts", list: [belts.add(ends, spec.length, spec.cost, spec.tier, spec.style)] });
  } else {
    const [a, z] = [real(spec.a), real(spec.b)];
    if (!a || !z) return false;
    if (spec.k === "p") {
      const fluid = fluidLookup(machines.all.values(), pipes.all.values());
      const c = checkPipe(
        d.world,
        a,
        z,
        pipes.all.values(),
        { [pipeItem(spec.grade)]: spec.cost },
        0,
        fluid,
        spec.style,
        spec.grade,
        spec,
      );
      if (!c.ok || c.cost !== spec.cost) return false;
      d.broadcast({
        t: "pipes",
        list: [pipes.add(a.id, z.id, c.path.length, c.cost, spec.style, spec.grade, c.slots)],
      });
    } else {
      if ([a, z].some((m) => linksOf(m.id, machines.cables.values()) >= MACHINES[m.type].maxLinks)) return false;
      d.broadcast({ t: "cables", list: [machines.addCable(a.id, z.id, spec.cost)] });
    }
  }
  return true;
}
