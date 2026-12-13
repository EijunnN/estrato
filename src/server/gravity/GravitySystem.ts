import type { ItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import type { StructureState } from "../../shared/data/structures";
import { COUPLER, sanitizeField, sanitizeReach } from "../../shared/gravity/fields";
import { ANCHOR, deckUnder, holdings } from "../../shared/gravity/levitation";
import type { GravityClientMsg } from "../../shared/gravity/msgs";
import type { ClientMsg, MachineState } from "../../shared/net/protocol";
import type { MachineSim } from "../machines/MachineSim";
import type { ServerPlayer } from "../state/players";
import { type Conduits, driveConduits } from "./conduits";

/** Players work a gravity machine from this far beyond its footprint (as any machine). */
const USE_REACH = 4.5;
/** Seconds between checks of which floating decks are held. */
const HOLD_EVERY = 0.5;
const units = (m: MachineState) => Object.values(m.items).reduce((n, v) => n + (v ?? 0), 0);

/**
 * G6 machines that act on the world around them: field generators take their mode and reach from players, couplers
 * pair by channel and throw cargo to the nearest receiver in reach, spending the power budget their network gave them
 * (consumers.ts fills `progress`; a starved network moves less).
 */
export class GravitySystem {
  private wait = 0;

  constructor(
    private readonly sim: () => MachineSim,
    private readonly structures: () => Iterable<StructureState> = () => [],
    private readonly belts: () => Conduits = () => ({ all: [], publish: () => {} }),
  ) {}

  handles(msg: ClientMsg): msg is GravityClientMsg {
    return msg.t === "gravity_set";
  }

  handle(p: ServerPlayer, msg: GravityClientMsg) {
    const sim = this.sim();
    const m = typeof msg.id === "number" ? sim.all.get(msg.id) : undefined;
    if (!m || Math.hypot(p.state.x - m.x, p.state.z - m.z) > MACHINES[m.type].radius + USE_REACH) return;
    if (m.type === "gravity_field") {
      if (msg.field !== undefined) m.field = sanitizeField(msg.field);
      if (msg.reach !== undefined) m.reach = sanitizeReach(msg.reach);
    } else if (m.type === "grav_coupler") {
      const ch = Math.floor(Number(msg.channel));
      if (ch >= 1 && ch <= COUPLER.CHANNELS) m.channel = ch;
      // Turning it around with cargo inside would strand it: empty first.
      if ((msg.mode === "send" || msg.mode === "receive") && units(m) === 0) m.droneMode = msg.mode;
    } else return;
    sim.touch(m.id);
  }

  tick(dt = 0) {
    const sim = this.sim();
    this.wait -= dt;
    if (this.wait <= 0) {
      this.wait = HOLD_EVERY;
      this.hold(sim);
    }
    const couplers = [...sim.all.values()].filter((m) => m.type === "grav_coupler" && !m.standby && !m.adrift);
    const receivers = couplers.filter((m) => m.droneMode === "receive");
    for (const from of couplers) {
      if (from.droneMode === "receive") continue;
      let to: MachineState | null = null;
      let best: number = COUPLER.RANGE;
      for (const r of receivers) {
        const d = Math.hypot(r.x - from.x, r.z - from.z);
        if (r.channel === from.channel && d <= best) [to, best] = [r, d];
      }
      const span = Math.round((best / COUPLER.RANGE) * 20) / 20;
      if (from.partner !== (to?.id ?? null) || (to && from.span !== span)) {
        from.partner = to?.id ?? null;
        from.span = to ? span : 1;
        sim.touch(from.id);
      }
      if (to && this.send(from, to)) for (const m of [from, to]) sim.touch(m.id);
    }
  }

  /**
   * Twice a second: which floating decks are held (what stands on one nobody holds pauses where it is: the emergency
   * protocol, nothing falls), which conduits have a working anchor in reach (the others run at belt speed), and how
   * loaded each anchor is by both.
   */
  private hold(sim: MachineSim) {
    const decks = [...this.structures()].filter((s) => s.type === "grav_foundation");
    const { held, by } = holdings(decks, sim.all.values());
    const anchors = [...sim.all.values()].filter((m) => m.type === "grav_anchor");
    const metres = driveConduits(this.belts(), anchors, (id) => sim.all.get(id));
    for (const m of sim.all.values()) {
      if (m.type === "grav_anchor") {
        const load = (by.get(m.id) ?? 0) / ANCHOR.PIECES + (metres.get(m.id) ?? 0) / ANCHOR.CONDUIT_M;
        const span = Math.round(Math.min(1, load) * 20) / 20;
        if ((m.span ?? 0) !== span) {
          m.span = span;
          sim.touch(m.id);
        }
        continue;
      }
      const deck = decks.length ? deckUnder(m, decks) : null;
      const adrift = !!deck && !held.has(deck.id);
      if (adrift === !!m.adrift) continue;
      if (adrift) m.adrift = true;
      else delete m.adrift;
      sim.touch(m.id);
    }
  }

  /** Throw what the power budget allows; the receiver counts what landed (`stored`: the campaign reads it). */
  private send(from: MachineState, to: MachineState): boolean {
    const room = MACHINES.grav_coupler.capacity - units(to);
    let n = Math.min(Math.floor(from.progress * COUPLER.RATE), room, units(from));
    if (n <= 0) return false;
    from.progress -= n / COUPLER.RATE;
    to.stored += n;
    for (const [item, have] of Object.entries(from.items) as [ItemId, number][]) {
      const take = Math.min(n, have);
      if (take <= 0) continue;
      from.items[item] = have - take;
      if (!from.items[item]) delete from.items[item];
      to.items[item] = (to.items[item] ?? 0) + take;
      n -= take;
    }
    return true;
  }
}
