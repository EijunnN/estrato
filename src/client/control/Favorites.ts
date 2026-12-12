import { type ItemId, isItemId } from "../../shared/data/items";
import type { Inventory } from "../../shared/net/protocol";
import { assignSlots, type Slots } from "../ui/hotbar/hotbarSlots";

const key = "estrato.favorites.v1";
export class Favorites {
  page = 0;
  private bars: Slots[] = Array.from({ length: 3 }, () => Array(8).fill(null));
  constructor(raw?: string) {
    try {
      const data = JSON.parse(raw ?? localStorage.getItem(key) ?? "null");
      if (!Array.isArray(data?.bars)) return;
      if ([0, 1, 2].includes(data.page)) this.page = data.page;
      this.bars.forEach((row, i) => {
        row.forEach((_, j) => {
          const item = data.bars[i]?.[j];
          if (isItemId(item) && !row.includes(item)) row[j] = item;
        });
      });
    } catch {}
  }
  get pins() {
    return this.bars[this.page]!;
  }
  serialize() {
    return JSON.stringify({ bars: this.bars, page: this.page });
  }
  private save() {
    try {
      localStorage.setItem(key, this.serialize());
    } catch {}
  }
  cycle(dir: number) {
    this.page = (this.page + 3 + Math.sign(dir)) % 3;
    this.save();
  }
  toggle(slot: number, id: ItemId | null) {
    if (slot < 0 || slot >= 8) return;
    const same = this.pins[slot] === id;
    if (id && this.pins.includes(id)) this.pins[this.pins.indexOf(id)] = null;
    this.pins[slot] = same ? null : id;
    this.save();
  }
  assign(prev: Slots, inv: Inventory) {
    if (!this.pins.some(Boolean)) return assignSlots(prev, inv);
    const slots = prev.map((id) => (this.pins.includes(id) ? null : id));
    const stock = { ...inv };
    this.pins.forEach((id, i) => {
      if (id) {
        slots[i] = id;
        stock[id] = 1;
      }
    });
    return assignSlots(slots, stock);
  }
}
