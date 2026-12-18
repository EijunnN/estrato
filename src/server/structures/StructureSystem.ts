import { BUILD_REACH } from "../../shared/data/machines";
import {
  isRoof,
  isStructureType,
  quarterTurn,
  STRUCTURE,
  STRUCTURES,
  type StructureState,
  type StructureType,
} from "../../shared/data/structures";
import { getLocale } from "../../shared/i18n/locale";
import { t } from "../../shared/i18n/t";
import type { ClientMsg, MachineState, ServerMsg, StructureClientMsg } from "../../shared/net/protocol";
import { machineOnTop, restsOn, snapStructure } from "../../shared/rules/structures";
import { stairAnchored } from "../../shared/structures/stairs";
import { type Aim, planRow, ZOOP_MAX } from "../../shared/structures/zoop";
import type { WorldGen } from "../../shared/world/worldgen";
import type { ServerPlayer } from "../state/players";

export interface StructureDeps {
  world: WorldGen;
  send(p: ServerPlayer, msg: ServerMsg): void;
  broadcast(msg: ServerMsg): void;
  syncInventory(p: ServerPlayer): void;
  fits(p: ServerPlayer, items: Array<[StructureType, number]>): boolean;
  /** Add items (clamped to the cap); returns how many fit. */
  give(p: ServerPlayer, item: StructureType, count: number): number;
  machines(): Iterable<MachineState>;
  felled(tree: number): boolean;
}

/** A piece as saved: [id, type, x, y, z, quarter turns]. */
export type SavedStructure = [number, StructureType, number, number, number, number];

const finite = (...v: unknown[]) => v.every((n) => typeof n === "number" && Number.isFinite(n));
/** "There is a <piece> on top": Spanish takes the article and a lowercase name, English the plain name. */
const onTop = (type: StructureType) => {
  const name = STRUCTURES[type].name;
  if (getLocale() !== "es") return t("works.pieceOnTopM", { name });
  const fem = ["ramp", "walkway", "stairs", "pillar"].includes(type);
  return t(fem ? "works.pieceOnTopF" : "works.pieceOnTopM", { name: name.toLowerCase() });
};
const aimOf = (a: Aim) => [a.x, a.y, a.z, a.rot];

/**
 * Foundations, ramps and walls: placed where a player aims, snapped by the same rules as the client's hologram
 * (shared/rules/structures.ts), paid with the piece's item; taken down for the item back, unless something stands
 * on the piece (a machine on a foundation, a wall on its edge, a wall or a floor on a wall).
 */
export class StructureSystem {
  readonly all = new Map<number, StructureState>();
  private nextId = 1;

  constructor(private readonly d: StructureDeps) {}

  handles(msg: ClientMsg): msg is StructureClientMsg {
    return msg.t === "structure" || msg.t === "unstructure" || msg.t === "structure_zoop";
  }

  handle(p: ServerPlayer, msg: StructureClientMsg) {
    let result: string | null = t("works.unknownPiece");
    if (msg.t === "structure" && isStructureType(msg.type) && finite(msg.x, msg.y, msg.z, msg.rot))
      result = this.build(p, msg.type, msg.x, msg.y, msg.z, msg.rot, msg.exact === true);
    else if (msg.t === "unstructure" && finite(msg.id)) result = this.dismantle(p, msg.id);
    else if (msg.t === "structure_zoop" && isStructureType(msg.type) && Array.isArray(msg.pieces))
      result = this.buildRow(p, msg.type, msg.pieces);
    this.d.send(p, result === null ? { t: "structured", ok: true } : { t: "structured", ok: false, reason: result });
  }

  list(): StructureState[] {
    return [...this.all.values()];
  }

  /** Place a piece; null when done, else why not. */
  build(
    p: ServerPlayer,
    type: StructureType,
    x: number,
    y: number,
    z: number,
    rot: number,
    exact = false,
  ): string | null {
    const item = STRUCTURES[type].item;
    if ((p.inventory[item] ?? 0) < 1) return t("works.noPiecesLeft", { name: STRUCTURES[type].name.toLowerCase() });
    const at = snapStructure(this.d.world, {
      ...{ type, x, y, z, rot, exact, from: p.state, structures: this.all.values() },
      ...{ machines: this.d.machines(), felled: (t: number) => this.d.felled(t) },
    });
    if (!at.ok) return at.reason;
    p.inventory[item] = (p.inventory[item] ?? 0) - 1;
    const s: StructureState = { id: this.nextId++, type, x: at.x, y: at.y, z: at.z, rot: at.rot };
    this.all.set(s.id, s);
    this.d.syncInventory(p);
    this.d.broadcast({ t: "structures", list: [s] });
    return null;
  }

  /**
   * Place a whole row (Zoop) in one go: every piece snapped against the ones before it and paid from the inventory, all
   * of them or none (rules in shared/structures/zoop.ts); null when done, else why not.
   */
  buildRow(p: ServerPlayer, type: StructureType, raw: unknown[]): string | null {
    const aims = raw.filter((a): a is Aim => typeof a === "object" && a !== null && finite(...aimOf(a as Aim)));
    if (!aims.length || aims.length !== raw.length || aims.length > ZOOP_MAX) return t("works.badRow");
    const plan = planRow(this.d.world, {
      ...{ type, aims, from: p.state, structures: this.all.values(), machines: this.d.machines() },
      ...{ felled: (t: number) => this.d.felled(t), inventory: p.inventory },
    });
    if (plan.ok < aims.length) {
      const bad = plan.pieces[plan.ok]?.at;
      return bad && !bad.ok ? bad.reason : t("works.badRow");
    }
    const item = STRUCTURES[type].item;
    p.inventory[item] = (p.inventory[item] ?? 0) - aims.length;
    const list = plan.pieces.map(({ at }) => {
      const s: StructureState = { id: this.nextId++, type, x: at.x, y: at.y, z: at.z, rot: at.rot };
      this.all.set(s.id, s);
      return s;
    });
    this.d.syncInventory(p);
    this.d.broadcast({ t: "structures", list });
    return null;
  }

  /** Take a piece down for its item back; null when done, else why not. */
  dismantle(p: ServerPlayer, id: number): string | null {
    const s = this.all.get(id);
    if (!s) return t("works.pieceGone");
    if (Math.hypot(s.x - p.state.x, s.z - p.state.z) > BUILD_REACH + STRUCTURE.GRID / 2) return t("rules.tooFar");
    for (const m of this.d.machines()) if (machineOnTop(s, m)) return t("works.machineOnTopFirst");
    const left = this.list().filter((a) => a.id !== id);
    for (const o of left) {
      if (!restsOn(o, s)) continue;
      if (o.type === "stairs" && stairAnchored(o, left)) continue;
      if (isRoof(o.type) && left.some((other) => restsOn(o, other))) continue;
      return onTop(o.type);
    }
    if (!this.d.fits(p, [[s.type, 1]])) return t("works.noRoom");
    this.all.delete(id);
    this.d.give(p, s.type, 1);
    this.d.broadcast({ t: "unstructure", id });
    return null;
  }

  insert({ type, x, y, z, rot }: StructureState) {
    const piece = { id: this.nextId++, type, x, y, z, rot };
    this.all.set(piece.id, piece);
    return piece;
  }
  save(): { structures: SavedStructure[]; next: number } {
    const quarter = (rot: number) => Math.round(quarterTurn(rot) / (Math.PI / 2));
    return { structures: this.list().map((s) => [s.id, s.type, s.x, s.y, s.z, quarter(s.rot)]), next: this.nextId };
  }

  load(saved: SavedStructure[], next: number) {
    for (const [id, type, x, y, z, q] of saved)
      if (isStructureType(type)) this.all.set(id, { id, type, x, y, z, rot: (q * Math.PI) / 2 });
    this.nextId = Math.max(next, Math.max(0, ...this.all.keys()) + 1);
  }
}
