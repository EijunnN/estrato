import { HEALTH } from "../../shared/data/constants";
import type { ServerMsg } from "../../shared/net/protocol";
import { clamp } from "../../shared/util/math";
import { TOXIC, type WorldGen } from "../../shared/world/worldgen";
import type { ServerPlayer } from "../state/players";

/**
 * Health in toxic air, authoritative: without a respirator a player loses
 * 16–22 HP/s in the gas (dead in about five seconds); in clean or filtered air
 * health comes back at 8 HP/s. At 0 the player is revived at the spawn with full
 * health and keeps everything they carry. Health goes to its player only when
 * its whole number, or the air around them, changes.
 */
export class HazardSystem {
  private readonly sent = new Map<number, string>();
  private readonly grace = new Map<number, number>();

  constructor(
    private readonly world: WorldGen,
    private readonly send: (p: ServerPlayer, m: ServerMsg) => void,
  ) {}

  tick(players: Iterable<ServerPlayer>, dt: number) {
    for (const p of players) {
      if (!p.joined) continue;
      const left = (this.grace.get(p.info.id) ?? 0) - dt;
      if (left > 0) this.grace.set(p.info.id, left);
      else this.grace.delete(p.info.id);
      const tox = left > 0 ? 0 : this.world.toxicity(p.state.x, p.state.z);
      const toxic = tox > TOXIC.THRESHOLD;
      const filtered = toxic && p.gear.face === "respirator";
      if (toxic && !filtered) {
        const k = (tox - TOXIC.THRESHOLD) / (1 - TOXIC.THRESHOLD);
        p.hp -= (HEALTH.DAMAGE_MIN + (HEALTH.DAMAGE_MAX - HEALTH.DAMAGE_MIN) * k) * dt;
      } else p.hp = Math.min(HEALTH.MAX, p.hp + HEALTH.REGEN * dt);
      const revived = p.hp <= 0;
      if (revived) this.revive(p);
      p.hp = clamp(p.hp, 0, HEALTH.MAX);
      // Once revived the player breathes the spawn's clean air, from this very tick.
      const air = revived ? { toxic: false, filtered: false } : { toxic, filtered };
      const hp = Math.ceil(p.hp);
      const key = `${hp}|${air.toxic}|${air.filtered}`;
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
