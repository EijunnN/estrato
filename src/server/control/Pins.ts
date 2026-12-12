import { MAX_PINS, type Pin, type PinMsg, validPin } from "../../shared/control/pins";
export class Pins {
  list: Pin[] = [];
  load(pins?: Pin[]) {
    this.list = Array.isArray(pins)
      ? pins.filter((p) => validPin(p) && typeof p.id === "string").slice(0, MAX_PINS)
      : [];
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
