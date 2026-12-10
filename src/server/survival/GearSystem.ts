import { type GearSlot, ITEMS, isItemId } from "../../shared/data/items";
import type { ClientMsg, GearState, ServerMsg } from "../../shared/net/protocol";
import { emptyGear } from "../../shared/net/survivalMsgs";
import type { Inventories } from "../state/Inventories";
import type { ServerPlayer } from "../state/players";

const KINDS = ["equip", "unequip"] as const;
type GearMsg = Extract<ClientMsg, { t: (typeof KINDS)[number] }>;

const SLOTS: readonly GearSlot[] = ["face", "back", "hands"];
const isSlot = (s: unknown): s is GearSlot => SLOTS.includes(s as GearSlot);

/**
 * Suit gear: equipping moves a gear item from the inventory into its own slot (face: respirator, back: jetpack,
 * hands: zipline; a worn one goes back), unequipping returns it if it fits. Like inventories, gear is parked under the player's operator key
 * while they are away and saved with the room.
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
    else if (msg.t === "unequip" && isSlot(msg.slot)) this.unequip(p, msg.slot);
  }

  claim(key: string): GearState {
    const g = this.parked.get(key) ?? emptyGear();
    this.parked.delete(key);
    return g;
  }

  park(p: ServerPlayer) {
    this.parked.set(p.ownerKey, { ...p.gear });
  }

  /** Everything to save: parked gear plus that of players online. */
  snapshot(online: Iterable<ServerPlayer>): Record<string, GearState> {
    const out: Record<string, GearState> = {};
    for (const [name, g] of this.parked) out[name] = { ...g };
    for (const p of online) out[p.ownerKey] = { ...p.gear };
    return out;
  }

  /** Saved gear: only real gear items, in their own slot (saves before v9 have no back slot, before v11 no hands). */
  restore(saved: Record<string, Partial<GearState>>) {
    for (const [name, g] of Object.entries(saved)) {
      const fit = (slot: GearSlot) => {
        const item = g[slot];
        return isItemId(item) && ITEMS[item].slot === slot ? item : null;
      };
      this.parked.set(name, { face: fit("face"), back: fit("back"), hands: fit("hands") });
    }
  }

  private equip(p: ServerPlayer, item: unknown) {
    const slot = isItemId(item) ? ITEMS[item].slot : undefined;
    if (!isItemId(item) || !slot || (p.inventory[item] ?? 0) < 1) return;
    const worn = p.gear[slot];
    if (worn === item) return;
    p.inventory[item] = (p.inventory[item] ?? 0) - 1;
    if (!p.inventory[item]) delete p.inventory[item];
    if (worn) this.inventories.give(p, worn, 1);
    p.gear[slot] = item;
    this.sync(p);
  }

  private unequip(p: ServerPlayer, slot: GearSlot) {
    const worn = p.gear[slot];
    if (!worn || !this.inventories.fits(p, [[worn, 1]])) return;
    this.inventories.give(p, worn, 1);
    p.gear[slot] = null;
    this.sync(p);
  }

  private sync(p: ServerPlayer) {
    this.send(p, { t: "gear", gear: { ...p.gear } });
    this.send(p, { t: "inv", inventory: p.inventory });
  }
}
