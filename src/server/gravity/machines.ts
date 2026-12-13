import { COUPLER, sanitizeField, sanitizeReach } from "../../shared/gravity/fields";
import type { MachineState } from "../../shared/net/protocol";

const units = (m: MachineState) => Object.values(m.items).reduce((n, v) => n + (v ?? 0), 0);

/** A gravity machine just placed or loaded: clean settings, nothing stray from a save. */
export function tidyGravity(m: MachineState) {
  if (m.type === "gravity_field") {
    m.field = sanitizeField(m.field);
    m.reach = sanitizeReach(m.reach);
  }
  if (m.type === "grav_coupler") {
    m.droneMode = m.droneMode === "receive" ? "receive" : "send";
    const ch = Math.floor(Number(m.channel));
    m.channel = ch >= 1 && ch <= COUPLER.CHANNELS ? ch : 1;
    m.partner = null; // found again on the first tick
    m.span = 1;
  }
}

/** Does it ask its network for power now? A field while it bends gravity, a coupler with cargo and a partner, a pad
 * with a vehicle to charge; anchors and lifts always (they hold things up). */
export function gravityWants(m: MachineState): boolean {
  if (m.type === "gravity_field") return (m.field ?? 0) > 0;
  if (m.type === "grav_coupler") return m.droneMode !== "receive" && m.partner != null && units(m) > 0;
  if (m.type === "hover_pad") return (m.recharge ?? 0) > 0;
  return true;
}
