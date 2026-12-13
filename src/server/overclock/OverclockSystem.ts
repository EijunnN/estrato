import { MACHINES } from "../../shared/data/machines";
import { ANOMALY, isAnomalyCrystal } from "../../shared/gravity/anomalies";
import type { ClientMsg } from "../../shared/net/protocol";
import { CORES } from "../../shared/overclock/coreSites";
import type { OverclockClientMsg } from "../../shared/overclock/msgs";
import { levelOf, OVERCLOCK, OVERCLOCKABLE } from "../../shared/overclock/overclock";
import type { BuildDeps } from "../machines/BuildSystem";
import type { MachineSim } from "../machines/MachineSim";
import type { ServerPlayer } from "../state/players";

/** Players work a machine's cores from this far beyond its footprint (as its other controls). */
const USE_REACH = 4.5;

/**
 * Overclocking: picking up the Stratic Cores floating in the world (each only once: `taken` is saved like felled
 * trees) and putting them into machines or taking them out. Every reach, stock and room is checked here.
 */
export class OverclockSystem {
  readonly taken = new Set<number>();

  constructor(
    private readonly d: BuildDeps,
    /** The room's machines (all of them, and touch: broadcast one with the next batch). */
    private readonly sim: () => Pick<MachineSim, "all" | "touch">,
  ) {}

  handles(msg: ClientMsg): msg is OverclockClientMsg {
    return msg.t === "core_pickup" || msg.t === "overclock";
  }

  handle(p: ServerPlayer, msg: OverclockClientMsg) {
    if (typeof msg.id !== "number") return;
    const why = msg.t === "core_pickup" ? this.pickup(p, msg.id) : this.clock(p, msg.id, msg.op);
    if (why) this.d.send(p, { t: "built", ok: false, reason: why });
  }

  /** Take a core from the world; null when done, else why not. */
  pickup(p: ServerPlayer, id: number): string | null {
    if (isAnomalyCrystal(id)) return this.harvest(p, id);
    const c = this.d.world.cores.site(id);
    if (!c || this.taken.has(id)) return "Ese núcleo ya no está";
    if (Math.hypot(p.state.x - c.x, p.state.z - c.z) > CORES.REACH + 1 || Math.abs(p.state.y - c.y) > 5)
      return "Demasiado lejos del núcleo";
    if (!this.d.fits(p, [["overclock_core", 1]])) return "Inventario lleno";
    this.taken.add(id);
    this.d.give(p, "overclock_core", 1);
    this.d.broadcast({ t: "cores", taken: [id], by: p.info.id });
    return null;
  }

  /** A gravitonic fragment orbiting an anomaly (it shares the cores' ledger): three crystals, once per room. */
  private harvest(p: ServerPlayer, id: number): string | null {
    const s = this.d.world.anomalies.siteOf(id);
    if (!s || this.taken.has(id)) return "Ese fragmento ya no está";
    if (Math.hypot(p.state.x - s.x, p.state.z - s.z) > s.radius + ANOMALY.REACH) return "Demasiado lejos del fragmento";
    if (!this.d.fits(p, [["graviton", ANOMALY.YIELD]])) return "Inventario lleno";
    this.taken.add(id);
    this.d.give(p, "graviton", ANOMALY.YIELD);
    this.d.broadcast({ t: "cores", taken: [id], by: p.info.id });
    return null;
  }

  /** Insert a core from the player's inventory into a machine, or take one out; null when done, else why not. */
  clock(p: ServerPlayer, id: number, op: unknown): string | null {
    const m = this.sim().all.get(id);
    if (!m || Math.hypot(p.state.x - m.x, p.state.z - m.z) > MACHINES[m.type].radius + USE_REACH)
      return "Demasiado lejos";
    if (!OVERCLOCKABLE.has(m.type)) return "Esta máquina no admite núcleos";
    const level = levelOf(m);
    if (op === "insert") {
      if (level >= OVERCLOCK.SLOTS) return "Ya tiene sus dos núcleos";
      if ((p.inventory.overclock_core ?? 0) < 1) return "No llevas ningún Núcleo Estrático";
      p.inventory.overclock_core = (p.inventory.overclock_core ?? 0) - 1;
      m.overclock = level === 0 ? 1 : 2;
      this.d.syncInventory(p);
    } else if (op === "remove") {
      if (level <= 0) return "No tiene núcleos";
      if (!this.d.fits(p, [["overclock_core", 1]])) return "Inventario lleno";
      m.overclock = level === 2 ? 1 : 0;
      this.d.give(p, "overclock_core", 1);
    } else return "Orden desconocida";
    this.sim().touch(m.id);
    return null;
  }

  save(): number[] {
    return [...this.taken];
  }

  load(ids: unknown) {
    if (Array.isArray(ids)) for (const id of ids) if (typeof id === "number") this.taken.add(id);
  }
}
