import { MACHINE_FOR_ITEM } from "../../shared/data/machines";
import type { ServerMsg } from "../../shared/net/protocol";
import { machineReady } from "../machines/machineLibrary";
import type { Welcome } from "../session/Session";
import { complete, extra, packs } from "./library";

export function needsFull(msg: ServerMsg) {
  switch (msg.t) {
    case "tech":
      return msg.tech.sandbox || msg.tech.unlocked.some((id) => id !== "logistics");
    case "techUnlocked":
      return msg.tech !== "logistics";
    case "machines":
      return msg.list.some((m) => !machineReady(m.type));
    case "inv":
      return Object.entries(msg.inventory).some(([id, n]) => {
        const type = MACHINE_FOR_ITEM[id as keyof typeof MACHINE_FOR_ITEM];
        return n && type && !machineReady(type);
      });
    case "ghost":
      return !!msg.item && !!MACHINE_FOR_ITEM[msg.item] && !machineReady(MACHINE_FOR_ITEM[msg.item]!);
    case "campaign":
      return msg.campaign.phase > 1;
    default:
      return false;
  }
}
export function advanced(w: Welcome) {
  return (
    w.campaign.phase > 1 ||
    !!w.trains.length ||
    !!w.blueprints?.some((bp) => bp.machines.some((m) => !machineReady(m.type))) ||
    !!w.robots?.length ||
    needsFull({ t: "tech", tech: w.tech }) ||
    needsFull({ t: "machines", list: w.machines }) ||
    needsFull({ t: "inv", inventory: w.inventory })
  );
}

// Keep reliable messages in arrival order while preparing a saved room. During play a fast
// collaborator can unlock a pack before idle prefetch finishes. In that case wait at the event.
export class RoomGate {
  private waiting = true;
  private pending: Array<() => void> = [];
  private loading = false;
  constructor(private failed: () => void) {}
  accept = (msg: ServerMsg, send: () => void) => {
    if (this.waiting || this.loading) {
      this.pending.push(() => this.accept(msg, send));
      return;
    }
    if (complete() || !needsFull(msg)) {
      send();
      return;
    }
    this.loading = true;
    this.pending.push(send);
    void packs(extra).then(() => this.open(), this.failed);
  };
  open() {
    this.waiting = this.loading = false;
    const list = this.pending;
    this.pending = [];
    for (const fn of list) fn();
  }
}
