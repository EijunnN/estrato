import { HEALTH } from "../../shared/data/constants";
import type { MachineState, ServerMsg } from "../../shared/net/protocol";
import { RADIATION, radiationField } from "../../shared/refining/radiation";
import { clamp } from "../../shared/util/math";
import { TOXIC, type WorldGen } from "../../shared/world/worldgen";
import type { ServerPlayer } from "../state/players";

/**
 * Health in toxic air and radiation (around uranium and working reactors), authoritative: without a respirator a
 * player loses 16–22 HP/s in the gas or the radiation (dead in about five seconds); in clean or filtered air
 * health comes back at 8 HP/s. At 0 the player is revived at the spawn with full
 * health and keeps everything they carry. Health goes to its player only when
 * its whole number, or the air around them, changes.
 */
export class HazardSystem {
  private readonly sent = new Map<number, string>();
  private readonly grace = new Map<number, number>();
  /** Radiation at (x, z), 0..1. */
  private readonly radiation: (x: number, z: number) => number;

  constructor(
    private readonly world: WorldGen,
    private readonly send: (p: ServerPlayer, m: ServerMsg) => void,
    /** The room's machines: working reactors are radiactive, like uranium deposits (refining/radiation.ts). */
    machines: () => Iterable<MachineState> = () => [],
  ) {
    this.radiation = radiationField(world, machines);
  }

  tick(players: Iterable<ServerPlayer>, dt: number) {
    for (const p of players) {
      if (!p.joined) continue;
      const left = (this.grace.get(p.info.id) ?? 0) - dt;
      if (left > 0) this.grace.set(p.info.id, left);
      else this.grace.delete(p.info.id);
      const tox = left > 0 ? 0 : this.world.toxicity(p.state.x, p.state.z);
      // Nuclear waste in the backpack glows softly too (shared/refining/radiation.ts).
      const carried = (p.inventory.nuclear_waste ?? 0) > 0 ? RADIATION.WASTE_STRENGTH : 0;
      const rad = left > 0 ? 0 : Math.max(carried, this.radiation(p.state.x, p.state.z));
      const toxic = tox > TOXIC.THRESHOLD;
      const hot = rad > 0;
      const filtered = (toxic || hot) && p.gear.face === "respirator";
      if ((toxic || hot) && !filtered) {
        const k = Math.max(toxic ? (tox - TOXIC.THRESHOLD) / (1 - TOXIC.THRESHOLD) : 0, rad);
        p.hp -= (HEALTH.DAMAGE_MIN + (HEALTH.DAMAGE_MAX - HEALTH.DAMAGE_MIN) * k) * dt;
      } else p.hp = Math.min(HEALTH.MAX, p.hp + HEALTH.REGEN * dt);
      const revived = p.hp <= 0;
      if (revived) this.revive(p);
      p.hp = clamp(p.hp, 0, HEALTH.MAX);
      // Once revived the player breathes the spawn's clean air, from this very tick.
      const air = revived
        ? { toxic: false, filtered: false }
        : { toxic, filtered, ...(hot ? { radiation: true } : {}) };
      const hp = Math.ceil(p.hp);
      const key = `${hp}|${air.toxic}|${air.filtered}|${!revived && hot}`;
      if (this.sent.get(p.info.id) === key) continue;
      this.sent.set(p.info.id, key);
      this.send(p, { t: "health", hp, ...air });
    }
  }

  forget(id: number) {
    this.sent.delete(id);
    this.grace.delete(id);
  }

  private revive(p: ServerPlayer) {
    const a = Math.random() * Math.PI * 2;
    const x = Math.cos(a) * 3;
    const z = Math.sin(a) * 3;
    const y = this.world.height(x, z);
    p.hp = HEALTH.MAX;
    p.state = { ...p.state, x, y, z };
    this.grace.set(p.info.id, HEALTH.GRACE);
    this.send(p, { t: "revive", x, y, z });
  }
}
