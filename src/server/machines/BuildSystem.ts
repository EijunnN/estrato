import { ITEMS, type ItemId, isItemId } from "../../shared/data/items";
import { MACHINES, type MachineType, machineFor } from "../../shared/data/machines";
import { liftFloors } from "../../shared/data/ports";
import { floorTop } from "../../shared/data/structures";
import type { ClientMsg } from "../../shared/net/protocol";
import type { TrainClientMsg } from "../../shared/net/trainMsgs";
import type { RouteStyle } from "../../shared/routing/route";
import { checkPlacement } from "../../shared/rules/placement";
import { type SupportAt, snapRise, whyCarries } from "../../shared/stacking/stacks";
import { BeltSim } from "../belts/BeltSim";
import { BeltSystem } from "../belts/BeltSystem";
import { DroneSystem } from "../drones/DroneSystem";
import { PipeSim } from "../pipes/PipeSim";
import { PipeSystem } from "../pipes/PipeSystem";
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
  ...["unbelt", "upgradeBelt", "belt_take", "pipe", "pipeSupport", "unpipe", "structure", "unstructure"],
  ...["structure_zoop", "drone"],
] as const;

export type { BuildDeps } from "./buildDeps";
export type BuildMsg = Extract<ClientMsg, { t: (typeof KINDS)[number] }>;
const finite = (...v: unknown[]) => v.every((n) => typeof n === "number" && Number.isFinite(n));
const styleOf = (s: unknown): RouteStyle => (s === "straight" ? "straight" : "curve");
/** How a new support is laid, from the network: belt tier and route, a rise in steps, or the support to stack it on. */
const supportOf = (m: SupportAt): SupportAt => ({
  ...{ tier: m.tier === 2 ? 2 : 1, style: styleOf(m.style) },
  ...{ rise: snapRise(m.rise), on: finite(m.on) ? m.on : undefined },
});
/** How a machine is placed: the height aimed at (on a floor), a lift's way and floors, a support's rise and floor level. */
type PlaceOpts = { aimY?: number; reversed?: boolean; floors?: number; rise?: number; level?: number };

/**
 * Everything a player builds or changes in the world beyond mining: placing
 * machines (validated with the same rules as the client's ghost), sharing build
 * previews and pings with teammates, wiring (WireSystem), laying belts
 * (BeltSystem) and water pipes (PipeSystem), using machines (MachineUse), drone ports (DroneSystem), felling trees.
 */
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
  private readonly lastGhost = new Map<number, number>();
  private readonly lastMark = new Map<number, number>();

  constructor(private readonly d: BuildDeps) {
    this.machines = new MachineSim(() => d.sun?.() ?? 1);
    this.trees = new TreeLedger(d.world);
    const machines = () => this.machines.all.values();
    this.structures = new StructureSystem({ ...d, machines, felled: (t) => this.trees.felled.has(t) });
    d.floorY = (x, z, level) => floorTop(this.structures.all.values(), x, z, level);
    this.wires = new WireSystem(this.machines, d, (p, item, x, z, rot) => this.place(p, item, x, z, rot));
    this.belts = new BeltSim(this.machines, d.research);
    const put = (type: MachineType) => (p: ServerPlayer, x: number, z: number, rot: number, at?: PlaceOpts) =>
      this.placeType(p, type, x, z, rot, at);
    this.laying = new BeltSystem(this.belts, this.machines, d, put("support"));
    this.pipes = new PipeSim(this.machines);
    this.piping = new PipeSystem(this.pipes, this.machines, d, put("pipe_support"));
    this.drones = new DroneSystem(this.machines, d);
    this.railway = new Railway(this.machines, d, put("rail_pillar"));
    const busy = (id: number) =>
      this.drones.busy(id) ?? this.railway.busy(id) ?? whyCarries(this.machines.all, d.world, id);
    const detach = (id: number) => this.railway.detach(id);
    this.using = new MachineUse(this.machines, this.wires, this.laying, this.piping, d, busy, detach);
  }

  handles(msg: ClientMsg): msg is BuildMsg | TrainClientMsg {
    return (KINDS as readonly string[]).includes(msg.t) || this.railway.handles(msg);
  }

  handle(p: ServerPlayer, msg: BuildMsg | TrainClientMsg) {
    if (this.railway.handles(msg)) return this.railway.handle(p, msg);
    const id = p.info.id;
    const now = this.d.now();
    if (msg.t === "build" && isItemId(msg.item) && finite(msg.x, msg.z, msg.rot)) {
      const o = { aimY: finite(msg.y) ? msg.y : undefined, floors: finite(msg.floors) ? msg.floors : undefined };
      this.build(p, msg.item, msg.x, msg.z, msg.rot, { ...o, reversed: msg.reversed === true });
    } else if (msg.t === "ghost" && now - (this.lastGhost.get(id) ?? 0) > 50) {
      this.lastGhost.set(id, now);
      const item = machineFor(msg.item) ? msg.item : null;
      const y = finite(msg.y) ? msg.y : undefined;
      if (item === null || finite(msg.x, msg.z, msg.rot))
        this.d.broadcast({ t: "ghost", player: id, item, x: msg.x, z: msg.z, rot: msg.rot, ok: !!msg.ok, y });
    } else if (msg.t === "mark" && finite(msg.x, msg.y, msg.z) && now - (this.lastMark.get(id) ?? 0) > 800) {
      this.lastMark.set(id, now);
      this.d.broadcast({ t: "mark", player: id, x: msg.x, y: msg.y, z: msg.z });
    } else if (msg.t === "machine" && typeof msg.id === "number") this.using.use(p, msg.id, msg.op, msg);
    else if (msg.t === "chop" && typeof msg.tree === "number") this.chop(p, msg.tree);
    else if (msg.t === "wire" && finite(msg.a, msg.b)) this.wires.wire(p, msg.a, msg.b);
    else if (msg.t === "wirePole" && finite(msg.from, msg.x, msg.z, msg.rot))
      this.wires.wirePole(p, msg.from, msg.x, msg.z, msg.rot, msg.tower ? "power_tower" : "pole");
    else if (msg.t === "unwire" && finite(msg.cable)) this.wires.unwire(p, msg.cable);
    else if (msg.t === "belt" && finite(msg.a, msg.aPort, msg.b, msg.bPort))
      this.laying.belt(p, msg.a, msg.aPort, msg.b, msg.bPort, msg.tier === 2 ? 2 : 1, styleOf(msg.style));
    else if (msg.t === "beltSupport" && finite(msg.from, msg.fromPort, msg.x, msg.z))
      this.laying.support(p, msg.from, msg.fromPort, msg.x, msg.z, supportOf(msg));
    else if (msg.t === "unbelt" && finite(msg.belt)) this.laying.unbelt(p, msg.belt);
    else if (msg.t === "upgradeBelt" && finite(msg.belt)) this.laying.upgrade(p, msg.belt);
    else if (msg.t === "belt_take" && finite(msg.id))
      this.laying.take(p, msg.id, finite(msg.itemId) ? msg.itemId : undefined);
    else if (msg.t === "pipe" && finite(msg.a, msg.b)) this.piping.pipe(p, msg.a, msg.b, styleOf(msg.style));
    else if (msg.t === "pipeSupport" && finite(msg.from, msg.x, msg.z))
      this.piping.support(p, msg.from, msg.x, msg.z, supportOf(msg));
    else if (msg.t === "unpipe" && finite(msg.pipe)) this.piping.unpipe(p, msg.pipe);
    else if (this.structures.handles(msg)) this.structures.handle(p, msg);
    else if (msg.t === "drone") this.drones.handle(p, msg);
  }

  /** What the room saves of what was built. */
  parts() {
    const { trees, machines, belts, pipes, structures, drones, railway } = this;
    return { trees, machines, belts, pipes, structures, drones, railway };
  }

  leave(p: ServerPlayer) {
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
  }

  private build(p: ServerPlayer, item: ItemId, x: number, z: number, rot: number, o: PlaceOpts) {
    const m = this.place(p, item, x, z, rot, o);
    if (typeof m === "string") this.d.send(p, { t: "built", ok: false, reason: m });
    else this.d.send(p, { t: "built", ok: true });
  }

  /** Place a machine kit (validated like the client's ghost); returns it, or why not. */
  private place(p: ServerPlayer, item: ItemId, x: number, z: number, rot: number, o: PlaceOpts = {}) {
    const type = machineFor(item);
    return type ? this.placeType(p, type, x, z, rot, o) : "Eso no se puede construir";
  }

  /** Place a machine, paying the item it is built from (a kit; a belt for a support). */
  private placeType(p: ServerPlayer, type: MachineType, x: number, z: number, rot: number, o: PlaceOpts = {}) {
    const item = MACHINES[type].item;
    if ((p.inventory[item] ?? 0) < 1) return `No tienes ${ITEMS[item].name}`;
    const { aimY, rise, level } = o;
    const at = checkPlacement(this.d.world, {
      ...{ type, x, z },
      from: level === undefined ? p.state : { ...p.state, y: level },
      machines: this.machines.all.values(),
      felled: (t) => this.trees.felled.has(t),
      ...{ structures: this.structures.all.values(), aimY, rise, rot: aimY === undefined ? undefined : rot },
    });
    if (!at.ok) return at.reason;
    p.inventory[item] = (p.inventory[item] ?? 0) - 1;
    const ore = at.node === null ? undefined : (depositOre(this.d.world, at.node) ?? undefined);
    const m = this.machines.add(type, at.x, at.z, at.rot ?? rot, p.info.hue, at.node, ore);
    if (at.y !== undefined) m.y = at.y;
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
