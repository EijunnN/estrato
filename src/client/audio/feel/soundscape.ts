import type { MachineState } from "../../../shared/net/protocol";
import { radiationField } from "../../../shared/refining/radiation";
import type { CapsuleViews } from "../../capsules/CapsuleViews";
import type { Alert } from "../../control/Monitor";
import type { Machines } from "../../machines/Machines";
import type { BotSwarm } from "../../robots/BotSwarm";
import type { ToolDeps } from "../../session/tools";
import type { Pos } from "../sfx";
import { cue } from "./cues";

export function transition(type: string, prev: boolean | undefined, value: boolean) {
  if (prev === undefined || prev === value) return;
  if (type === "power_switch") return value ? "open" : "close";
  if (type === "logic_sensor" || type === "sign_panel") return "signal";
}
export function tickRate(strength: number, filtered: boolean) {
  return strength <= 0 ? 0 : (1 + 17 * strength) * (filtered ? 0.22 : 1);
}
export class Soundscape {
  private previous = new Map<number, boolean>();
  private alerts = new Set<string>();
  private nextAlert = 0;
  private nextSample = 0;
  private nextBeacon = 0;
  private nextBot = 0;
  private nextTick = 0;
  private field: ReturnType<typeof radiationField>;
  private hot = 0;
  constructor(
    private d: ToolDeps,
    private machines: Machines,
  ) {
    this.field = radiationField(d.scene.world, () => machines.footprints());
  }
  update(caps: CapsuleViews, swarm: BotSwarm, alerts: Alert[], filtered: boolean) {
    const { audio: a, player, inventory } = this.d;
    const now = a.bus()?.ctx.currentTime;
    if (now === undefined) return;
    const p = player.pos;
    if (now >= this.nextSample) {
      this.nextSample = now + 0.16;
      this.hot = Math.max(this.field(p.x, p.z), inventory().nuclear_waste ? 0.3 : 0);
      const fresh = new Set(alerts.map((x) => x.m.id + x.why));
      if (now >= this.nextAlert && [...fresh].some((k) => !this.alerts.has(k))) {
        cue(a, "alert");
        this.nextAlert = now + 14;
      }
      this.alerts = fresh;
      const current = new Map<number, boolean>();
      for (const m of this.machines.footprints()) {
        if (!["power_switch", "logic_sensor", "sign_panel"].includes(m.type) || Math.hypot(m.x - p.x, m.z - p.z) > 26)
          continue;
        const on = !!(m.type === "power_switch" ? m.open : m.signal);
        current.set(m.id, on);
        this.logic(m, transition(m.type, this.previous.get(m.id), on));
      }
      this.previous = current;
    }
    if (this.hot && now >= this.nextTick) {
      this.nextTick = now + 0.023 - Math.log(Math.max(0.001, Math.random())) / tickRate(this.hot, filtered);
      a.burst({
        type: "bandpass",
        freq: filtered ? 1370 : 3400 + Math.random() * 1200,
        dur: 0.018,
        gain: filtered ? 0.024 : 0.108,
      });
    }
    if (now >= this.nextBot) {
      this.nextBot = now + 0.175;
      const bots = [...swarm.sounds()]
        .filter((b) => p.distanceToSquared(b.pos) < 400)
        .sort((a, b) => p.distanceToSquared(a.pos) - p.distanceToSquared(b.pos));
      for (const [i, b] of bots.slice(0, 3).entries()) {
        a.tone(184 + i * 27 + Math.random() * 12, 0.49, 0.036, "triangle", b.pos, 0, 0.083);
        if (b.welding)
          a.burst({ type: "bandpass", freq: 2350 + Math.random() * 1700, dur: 0.115, gain: 0.123, pos: b.pos });
      }
    }
    if (now >= this.nextBeacon) {
      this.nextBeacon = now + 0.6;
      const site = caps
        .marks(p)
        .filter((c) => !caps.state(c.id).open && p.distanceToSquared(c) < 85 ** 2)
        .sort((a, b) => p.distanceToSquared(a) - p.distanceToSquared(b))[0];
      if (site) {
        const fed = caps.state(site.id).fed;
        this.nextBeacon = now + (fed ? 0.75 : 3.6);
        const pos = { ...site, y: site.y + 2 };
        a.tone(fed ? 277 : 740, 0.72, 0.23, "sine", pos, 0, 0.085);
        a.tone(554, 0.53, 0.22, "sine", pos, 0.33, 0.055);
      }
    }
  }
  private logic(m: MachineState, kind: ReturnType<typeof transition>) {
    if (!kind) return;
    const a = this.d.audio;
    const pos: Pos = { x: m.x, y: (m.y ?? this.d.scene.world.height(m.x, m.z)) + 1, z: m.z };
    if (kind === "signal") {
      a.tone(m.signal ? 740 : 554, 0.16, 0.063, "sine", pos);
      return;
    }
    const open = kind === "open";
    a.burst({ type: "lowpass", freq: open ? 1730 : 810, dur: 0.18, gain: 0.59, pos });
    a.tone(open ? 182 : 89, 0.34, 0.21, "triangle", pos, 0.012);
    a.burst({ type: "bandpass", freq: 2400, dur: 0.063, gain: 0.21, pos }, open ? 0.09 : 0.046);
  }
}
