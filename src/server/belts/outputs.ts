import type { ItemId } from "../../shared/data/items";
import type { BeltState, MachineState } from "../../shared/net/protocol";
import { lanes, type Store } from "../../shared/storage/types";
import { takeOne } from "./beltIo";

type Pending = { belt: BeltState; to: MachineState; slot: number };
type Send = (belt: BeltState, item: ItemId) => void;

/** Dispatch after movement so belt insertion order cannot override the selected priorities. */
export class StorageOutputs {
  private readonly ready = new Map<MachineState, Pending[]>();
  private readonly cursor = new WeakMap<MachineState, number>();

  queue(m: MachineState, type: Store, belt: BeltState, to: MachineState) {
    const slot = belt.fromPort - lanes[type];
    if (m.outlets?.[slot]?.item === "none") return;
    let list = this.ready.get(m);
    if (!list) {
      list = [];
      this.ready.set(m, list);
    }
    list.push({ belt, to, slot });
  }

  flush(wants: (to: MachineState, item: ItemId, b: BeltState) => boolean, send: Send) {
    for (const [m, list] of this.ready) {
      const start = this.cursor.get(m) ?? 0;
      let sent = false;
      for (const priority of [true, false]) {
        for (let i = 0; i < list.length; i++) {
          const j = (i + start) % list.length;
          const { slot, belt, to } = list[j]!;
          const rule = m.outlets?.[slot];
          if (!!rule?.priority !== priority) continue;
          const item = takeOne(m, (id) => (!rule || rule.item === "any" || rule.item === id) && wants(to, id, belt));
          if (!item) continue;
          send(belt, item);
          if (!sent) this.cursor.set(m, j + 1);
          sent = true;
        }
      }
    }
    this.ready.clear();
  }
}
