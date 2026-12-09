import { ITEMS, isItemId } from "../../shared/data/items";
import type { ClientMsg, GearState, ServerMsg } from "../../shared/net/protocol";
import { emptyGear } from "../../shared/net/survivalMsgs";
import type { Inventories } from "../state/Inventories";
import type { ServerPlayer } from "../state/players";

const KINDS = ["equip", "unequip"] as const;
type GearMsg = Extract<ClientMsg, { t: (typeof KINDS)[number] }>;

/**
 * Suit gear: equipping moves a gear item from the inventory into its slot (a
 * worn one goes back), unequipping returns it if it fits. Like inventories,
 * gear is parked under the player's name while they are away and saved with the room.
 */
export class GearSystem {
  readonly parked = new Map<string, GearState>();

  constructor(
    private readonly inventories: Inventories,
    private readonly send: (p: ServerPlayer, m: ServerMsg) => void,
  ) {}

  handles(msg: ClientMsg): msg is GearMsg {
    return (KINDS as readonly string[]).includes(msg.t);
  }

  handle(p: ServerPlayer, msg: GearMsg) {
    if (msg.t === "equip") this.equip(p, msg.item);
    else if (msg.t === "unequip" && msg.slot === "face") this.unequip(p);
  }

  claim(name: string): GearState {
    const g = this.parked.get(name) ?? emptyGear();
    this.parked.delete(name);
    return g;
  }

  park(p: ServerPlayer) {
    this.parked.set(p.info.name, { ...p.gear });
  }

  /** Everything to save: parked gear plus that of players online. */
  snapshot(online: Iterable<ServerPlayer>): Record<string, GearState> {
    const out: Record<string, GearState> = {};
    for (const [name, g] of this.parked) out[name] = { ...g };
    for (const p of online) out[p.info.name] = { ...p.gear };
    return out;
  }

  /** Saved gear: only real gear items, in their own slot. */
  restore(saved: Record<string, Partial<GearState>>) {
    for (const [name, g] of Object.entries(saved)) {
      const face = isItemId(g.face) && ITEMS[g.face].slot === "face" ? g.face : null;
      this.parked.set(name, { face });
    }
  }

  private equip(p: ServerPlayer, item: unknown) {
    if (!isItemId(item) || ITEMS[item].slot !== "face" || (p.inventory[item] ?? 0) < 1) return;
    const worn = p.gear.face;
    if (worn === item) return;
    p.inventory[item] = (p.inventory[item] ?? 0) - 1;
    if (!p.inventory[item]) delete p.inventory[item];
    if (worn) this.inventories.give(p, worn, 1);
    p.gear.face = item;
    this.sync(p);
  }

  private unequip(p: ServerPlayer) {
    const worn = p.gear.face;
    if (!worn || !this.inventories.fits(p, [[worn, 1]])) return;
    this.inventories.give(p, worn, 1);
    p.gear.face = null;
    this.sync(p);
  }

  private sync(p: ServerPlayer) {
    this.send(p, { t: "gear", gear: { ...p.gear } });
    this.send(p, { t: "inv", inventory: p.inventory });
  }
}
