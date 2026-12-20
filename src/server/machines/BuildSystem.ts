import { contractHint, contractPhase } from "../../shared/campaign/expansions";
import { ITEMS, type ItemId, isItemId } from "../../shared/data/items";
import { MACHINES, type MachineType, machineFor } from "../../shared/data/machines";
import { beltTier, liftFloors } from "../../shared/data/ports";
import { RECIPE_BY_ID } from "../../shared/data/recipes";
import { floorTop } from "../../shared/data/structures";
import { techDone } from "../../shared/data/tech";
import { grade } from "../../shared/hydraulics/lines";
import { t } from "../../shared/i18n/t";
import type { ClientMsg } from "../../shared/net/protocol";
import type { TrainClientMsg } from "../../shared/net/trainMsgs";
import { fieldAt } from "../../shared/petro/fields";
import { checkPlacement, machineGroundY } from "../../shared/rules/placement";
import { whyCarries } from "../../shared/stacking/stacks";
import { BeltSim } from "../belts/BeltSim";
import { BeltSystem } from "../belts/BeltSystem";
import { finite, type PlaceOpts, styleOf, supportOf } from "../build/options";
import { execute, precision } from "../build/precision";
import { DroneSystem } from "../drones/DroneSystem";
import { PipeSim } from "../pipes/PipeSim";
import { PipeSystem } from "../pipes/PipeSystem";
import { TeamSignals } from "../presence/TeamSignals";
import { depositOre } from "../state/DepositLedger";
import type { ServerPlayer } from "../state/players";
import { TreeLedger } from "../state/TreeLedger";
import { StructureSystem } from "../structures/StructureSystem";
import { Railway } from "../trains/Railway";
import type { BuildDeps } from "./buildDeps";
import { MachineSim } from "./MachineSim";
import { MachineUse } from "./MachineUse";
import { WireSystem } from "./WireSystem";

const KINDS = [
  ...["build", "ghost", "mark", "machine", "chop", "wire", "wirePole", "unwire", "belt", "beltSupport"],
  ...["unbelt", "upgradeBelt", "belt_take", "pipe", "pipeSupport", "upgradePipe", "unpipe", "structure", "unstructure"],
  ...["structure_zoop", "drone"],
] as const;

export type { BuildDeps } from "./buildDeps";
export type BuildMsg =
  | import("../../shared/build/msgs").PrecisionMsg
  | Extract<ClientMsg, { t: (typeof KINDS)[number] }>;
export class BuildSystem {
  readonly machines: MachineSim;
  readonly trees: TreeLedger;
  readonly belts: BeltSim;
  readonly pipes: PipeSim;
  readonly structures: StructureSystem;
  readonly drones: DroneSystem;
  readonly railway: Railway;
  private readonly wires: WireSystem;
  private readonly laying: BeltSystem;
  private readonly piping: PipeSystem;
  private readonly using: MachineUse;
  private readonly signals: TeamSignals;
  constructor(private readonly d: BuildDeps) {
    this.machines = new MachineSim(() => d.sun?.() ?? 1, d.research?.produced, d.day);
    this.signals = new TeamSignals((m) => d.broadcast(m));
    this.trees = new TreeLedger(d.world);
    const machines = () => this.machines.all.values();
    this.structures = new StructureSystem({ ...d, machines, felled: (t) => this.trees.felled.has(t) });
    d.roadSites = () => this.structures.all.values();
    d.felledTree = (id) => this.trees.felled.has(id);
    d.floorY = (x, z, level) => floorTop(this.structures.all.values(), x, z, level);
    this.wires = new WireSystem(this.machines, d, (p, item, x, z, rot) => this.place(p, item, x, z, rot));
    this.belts = new BeltSim(this.machines, d.research, d.research?.conduitDelivered);
    const put = (type: MachineType) => (p: ServerPlayer, x: number, z: number, rot: number, at?: PlaceOpts) =>
      this.placeType(p, type, x, z, rot, at);
    this.laying = new BeltSystem(this.belts, this.machines, d, put("support"));
    this.pipes = new PipeSim(this.machines, (m) => machineGroundY(m, d.world));
    this.piping = new PipeSystem(this.pipes, this.machines, d, put("pipe_support"));
    this.drones = new DroneSystem(this.machines, d);
    this.railway = new Railway(this.machines, d, put("rail_pillar"));
    const busy = (id: number) =>
      this.drones.busy(id) ?? this.railway.busy(id) ?? d.busy?.(id) ?? whyCarries(this.machines.all, d.world, id);
    const detach = (id: number) => this.railway.detach(id);
    this.using = new MachineUse(this.machines, this.wires, this.laying, this.piping, d, busy, detach);
  }
  handles(msg: ClientMsg): msg is BuildMsg | TrainClientMsg {
    return precision(msg) || (KINDS as readonly string[]).includes(msg.t) || this.railway.handles(msg);
  }

  handle(p: ServerPlayer, msg: BuildMsg | TrainClientMsg) {
    if (this.railway.handles(msg)) return this.railway.handle(p, msg);
    if (precision(msg)) {
      const reason = execute(this, this.d, p, msg);
      return this.d.send(p, { t: "precision_result", action: msg.t, ok: !reason, reason });
    }
    if (msg.t === "build" && isItemId(msg.item) && finite(msg.x, msg.z, msg.rot)) {
      const o = {
        precise: msg.precise === true,
        aimY: finite(msg.y) ? msg.y : undefined,
        floors: finite(msg.floors) ? msg.floors : undefined,
      };
      this.build(p, msg.item, msg.x, msg.z, msg.rot, { ...o, reversed: msg.reversed === true });
    } else if (msg.t === "ghost") this.signals.ghost(p.info.id, msg, this.d.now());
    else if (msg.t === "mark") this.signals.mark(p.info.id, msg, this.d.now());
    else if (msg.t === "machine" && typeof msg.id === "number") this.using.use(p, msg.id, msg.op, msg);
    else if (msg.t === "chop" && typeof msg.tree === "number") this.chop(p, msg.tree);
    else if (msg.t === "wire" && finite(msg.a, msg.b)) this.wires.wire(p, msg.a, msg.b);
    else if (msg.t === "wirePole" && finite(msg.from, msg.x, msg.z, msg.rot))
      this.wires.wirePole(p, msg.from, msg.x, msg.z, msg.rot, msg.tower ? "power_tower" : "pole");
    else if (msg.t === "unwire" && finite(msg.cable)) this.wires.unwire(p, msg.cable);
    else if (msg.t === "belt" && finite(msg.a, msg.aPort, msg.b, msg.bPort))
      this.laying.belt(p, msg.a, msg.aPort, msg.b, msg.bPort, beltTier(msg.tier), styleOf(msg.style));
    else if (msg.t === "beltSupport" && finite(msg.from, msg.fromPort, msg.x, msg.z))
      this.laying.support(p, msg.from, msg.fromPort, msg.x, msg.z, supportOf(msg));
    else if (msg.t === "unbelt" && finite(msg.belt)) this.laying.unbelt(p, msg.belt);
    else if (msg.t === "upgradeBelt" && finite(msg.belt)) this.laying.upgrade(p, msg.belt, msg.tier);
    else if (msg.t === "belt_take" && finite(msg.id))
      this.laying.take(p, msg.id, finite(msg.itemId) ? msg.itemId : undefined);
    else if (msg.t === "pipe" && finite(msg.a, msg.b))
      this.piping.pipe(p, msg.a, msg.b, styleOf(msg.style), grade(msg.grade), msg);
    else if (msg.t === "upgradePipe" && finite(msg.pipe)) this.piping.upgrade(p, msg.pipe, grade(msg.grade));
    else if (msg.t === "pipeSupport" && finite(msg.from, msg.x, msg.z))
      this.piping.support(p, msg.from, msg.x, msg.z, supportOf(msg), grade(msg.grade), msg.aSlot);
    else if (msg.t === "unpipe" && finite(msg.pipe)) this.piping.unpipe(p, msg.pipe);
    else if (this.structures.handles(msg)) this.structures.handle(p, msg);
    else if (msg.t === "drone") this.drones.handle(p, msg);
  }

  parts() {
    const { trees, machines, belts, pipes, structures, drones, railway } = this;
    return { trees, machines, belts, pipes, structures, drones, railway };
  }

  leave(p: ServerPlayer) {
    this.railway.heavy.orders.logs.delete(p);
    this.d.broadcast({ t: "ghost", player: p.info.id, item: null, x: 0, z: 0, rot: 0, ok: false });
  }

  tick(dt: number) {
    const changed = this.machines.tick(dt);
    if (changed.length) this.d.broadcast({ t: "machines", list: changed });
    const moved = this.belts.tick(dt);
    if (moved.length) this.d.broadcast({ t: "belts", list: moved });
    const flowing = this.pipes.tick(dt);
    if (flowing.length) this.d.broadcast({ t: "pipes", list: flowing });
    this.drones.tick(dt);
    this.railway.tick(dt);
    this.machines.industry.tick(dt, this.d.broadcast);
  }

  private build(p: ServerPlayer, item: ItemId, x: number, z: number, rot: number, o: PlaceOpts) {
    const m = this.place(p, item, x, z, rot, o);
    if (typeof m === "string") return this.d.send(p, { t: "built", ok: false, reason: m });
    this.d.send(p, { t: "built", ok: true });
    // Their last one: the preview goes as the machine appears (their own client's clear can come a frame late).
    if (!(p.inventory[item] ?? 0)) this.signals.clearGhost(p.info.id);
  }

  private place(p: ServerPlayer, item: ItemId, x: number, z: number, rot: number, o: PlaceOpts = {}) {
    const type = machineFor(item);
    return type ? this.placeType(p, type, x, z, rot, o) : t("works.cantBuild");
  }

  private placeType(p: ServerPlayer, type: MachineType, x: number, z: number, rot: number, o: PlaceOpts = {}) {
    const item = MACHINES[type].item;
    const tech = RECIPE_BY_ID.get(type)?.tech;
    if (this.d.research && contractPhase(tech) && !techDone(this.d.research.state, tech!)) return contractHint(tech);
    if ((p.inventory[item] ?? 0) < 1) return t("works.youLack", { name: ITEMS[item].name });
    const { aimY, rise, level } = o;
    const at = checkPlacement(this.d.world, {
      ...{ type, x, z },
      from: level === undefined ? p.state : { ...p.state, y: level },
      machines: this.machines.all.values(),
      felled: (t) => this.trees.felled.has(t),
      ...{
        structures: this.structures.all.values(),
        aimY,
        rise,
        rot: type === "hydro" ? rot : aimY === undefined || o.precise ? undefined : rot,
      },
    });
    if (!at.ok) return at.reason;
    p.inventory[item] = (p.inventory[item] ?? 0) - 1;
    const ore = at.node === null ? undefined : (depositOre(this.d.world, at.node) ?? undefined);
    const m = this.machines.add(type, at.x, at.z, at.rot ?? rot, p.info.hue, at.node, ore);
    if (at.y !== undefined) m.y = at.y;
    if (MACHINES[type].onOil) m.rich = fieldAt(this.d.world, at.x, at.z)?.purity ?? 1;
    if (o.reversed && type === "lift") m.reversed = true;
    const floors = liftFloors({ type, floors: o.floors });
    if (floors > 1) m.floors = floors;
    this.d.syncInventory(p);
    this.d.broadcast({ t: "machines", list: [m] });
    return m;
  }

  private chop(p: ServerPlayer, tree: number) {
    const r = this.trees.chop(p, tree, this.d.now());
    if (!r) return;
    this.d.broadcast({ t: "chopped", tree, player: p.info.id, hits: r.hits, felled: r.felled });
    if (!r.felled) return;
    this.d.give(p, "logs", r.logs);
    this.d.give(p, "branches", r.branches);
  }
}
