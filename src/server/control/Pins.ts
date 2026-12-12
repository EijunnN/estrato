import { MAX_PINS, type Pin, type PinMsg, validPin } from "../../shared/control/pins";
import type { ClientMsg, ServerMsg } from "../../shared/net/protocol";
export class Pins {
  list: Pin[] = [];
  /** `broadcast`: how the room hears of a change (none: `apply` only reports it). */
  constructor(private readonly broadcast?: (m: ServerMsg) => void) {}
  load(pins?: Pin[]) {
    this.list = Array.isArray(pins)
      ? pins.filter((p) => validPin(p) && typeof p.id === "string").slice(0, MAX_PINS)
      : [];
  }
  handles(m: ClientMsg): m is PinMsg {
    return m.t === "pin_add" || m.t === "pin_remove";
  }
  handle(_p: unknown, m: PinMsg) {
    if (this.apply(m)) this.broadcast?.({ t: "pins", list: this.list });
  }
  apply(m: PinMsg) {
    if (m.t === "pin_remove") {
      const i = this.list.findIndex((p) => p.id === m.id);
      if (i < 0) return false;
      this.list.splice(i, 1);
    } else {
      if (!validPin(m) || this.list.length >= MAX_PINS) return false;
      this.list.push({ id: crypto.randomUUID(), x: m.x, z: m.z, name: m.name.trim(), color: m.color });
    }
    return true;
  }
}
