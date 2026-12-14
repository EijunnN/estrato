import { techDone } from "../../shared/data/tech";
import type { HorizonDeed } from "../../shared/horizon/catalog";
import { stability } from "../../shared/horizon/deep";
import { type HorizonCommand, type HState, initial, sanitize } from "../../shared/horizon/model";
import { reading } from "../../shared/horizon/sim";
import { t } from "../../shared/i18n/t";
import { projects } from "../../shared/industry/contracts";
import { processes } from "../../shared/orbit/catalog";
import { type Member, type Pilot, type Point, pilot, type State } from "../../shared/orbit/model";
import type { BuildDeps } from "../machines/BuildSystem";
import type { Orbit } from "../orbit/Orbit";
import type { ServerPlayer } from "../state/players";
import { coronaCommand, jobsTick, pins } from "./corona";
import { arm, dawnTick } from "./dawn";
import { baseTick, deepCommand, drift } from "./deep";
import { echoCommand, echoTick } from "./echo";
import { gridTick, type Meter } from "./grid";
import { convoyTick, laneCommand } from "./lanes";
import { sail, voyage } from "./voyage";

/** How often the project is simulated and sent (s). */
const STEP = 0.5;
/** Recipes each orbital module had before G8 (a saved piece picks its recipe by `target % recipes`). */
const LEGACY: Record<string, number> = { lab: 2, assemble: 1 };
/** Aboard Umbra or out at the deep base: beyond the station, where the orbital rules do not reach. */
export const far = (p: Pilot) => p.zone === "umbra" || p.zone === "deep";
const ECHO = new Set(["lens", "auto", "probe", "recover", "correlate"]);
const SHIP = new Set(["yard", "umbra", "board", "leave", "load", "tank", "depart", "recall", "evac"]);
const CORONA = new Set(["part", "queue", "strip", "start", "stop", "cool", "repair", "charge", "rx", "rxset"]);
/** What an order is judged with: the project, the station it shares stock with, and who gives it from where. */
export interface Ctx {
  h: HState;
  o: State;
  crew: Map<string, Pilot>;
  seed: number;
  free: boolean;
  a: Pilot;
  name: string;
  /** Another player's suit, by id. */
  find(id?: number): Pilot | undefined;
}

/**
 * Proyecto Horizonte de Sucesos (phase 9), authoritative: the investigation of the singularity from the observatory,
 * and what is built on it. It shares the orbital station's stock and crew (server/orbit) and has its own clock.
 */
export class Horizon {
  state: HState = initial();
  private pending = 0;
  private sync = 0;
  private vectors = new Map<number, Point & { age: number }>();
  private meter: Meter = new Map();
  private had = false;
  constructor(
    private readonly seed: number,
    private readonly orbit: Orbit,
    private readonly deps: BuildDeps,
    private readonly note: (d: HorizonDeed) => void,
  ) {}
  private get free() {
    return !!this.deps.research?.state.sandbox;
  }
  private get open() {
    return !!this.deps.research && techDone(this.deps.research.state, "horizon");
  }
  save(): HState {
    return structuredClone(this.state);
  }
  /** `saved` undefined: a room from before G8, whose orbital modules keep the recipe they were running. */
  load(saved: unknown) {
    if (saved === undefined)
      for (const b of this.orbit.state.pieces) {
        const n = LEGACY[b.kind];
        if (n && processes[b.kind]) b.target %= n;
      }
    this.state = sanitize(saved);
    // Nobody is left where the ship no longer is: a seat with no ship is a place in the station.
    if (!this.state.umbra)
      for (const q of this.orbit.crew.values()) if (far(q)) Object.assign(q, pilot(), { zone: "station" });
  }
  view() {
    return this.state;
  }
  voyagers(): Member[] {
    const out: Member[] = [];
    for (const player of this.orbit.players.values()) {
      const q = this.orbit.crew.get(player.ownerKey);
      if (q && player.joined && far(q)) out.push({ ...q, ...player.info });
    }
    return out;
  }
  handle(p: ServerPlayer, m: HorizonCommand) {
    const refuse = (reason: string) => this.deps.send(p, { t: "built", ok: false, reason });
    if (!this.open) return refuse(t("deepOps.phase9"));
    if (m.op === "arm" && !this.free && this.orbit.factory.machines.industry.level < projects.length)
      return refuse(t("industry.gate"));
    const crew = this.orbit.crew;
    const a = crew.get(p.ownerKey) ?? pilot();
    if (m.op === "move") {
      const q = m.point;
      if (a.zone === "deep" && q && [q.x, q.y, q.z].every(Number.isFinite) && Math.hypot(q.x, q.y, q.z) <= 1.001)
        this.vectors.set(p.info.id, { x: q.x, y: q.y, z: q.z, age: 0 });
      return;
    }
    const find = (id?: number) => {
      const who = this.orbit.players.get(id ?? p.info.id);
      return who && crew.get(who.ownerKey);
    };
    const base = { h: this.state, o: this.orbit.state, crew, seed: this.seed, free: this.free };
    const c: Ctx = { ...base, a, find, name: p.info.name };
    const error = ECHO.has(m.op)
      ? a.zone !== "station" && !this.free
        ? t("deepOps.consoles")
        : echoCommand(c.h, c.o, this.seed, m, this.free)
      : SHIP.has(m.op)
        ? voyage(c, m)
        : m.op === "lane"
          ? laneCommand(c, m)
          : m.op === "arm"
            ? arm(c, m)
            : CORONA.has(m.op)
              ? coronaCommand(c, m)
              : deepCommand(c, m);
    if (error) return refuse(error);
    if (a.zone !== "ground" && !crew.has(p.ownerKey)) crew.set(p.ownerKey, a);
    this.publish();
  }
  tick(dt: number) {
    if (!this.open) return;
    const h = this.state;
    h.clock += dt;
    const r = reading(this.seed, h.clock);
    let any = false;
    for (const p of this.orbit.players.values()) {
      const q = this.orbit.crew.get(p.ownerKey);
      if (!q || !far(q)) continue;
      any = true;
      const v = this.vectors.get(p.info.id);
      if (v) v.age += dt;
      if (q.zone === "deep") drift(q, v && v.age < 0.35 ? v : { x: 0, y: 0, z: 0 }, h, r, dt, pins(h.grid));
    }
    this.sync -= dt;
    if ((any || this.had) && this.sync <= 0) {
      this.sync = 0.1;
      this.had = any; // one last, empty list tells everybody the deep region is empty again
      this.deps.broadcast({ t: "voyagers", crew: this.voyagers() });
    }
    this.pending += dt;
    if (this.pending < STEP - 1e-8) return;
    const step = this.pending;
    this.pending = 0;
    if (echoTick(h, this.orbit.state, this.seed, step)) this.note("echo");
    sail({ h }, step);
    baseTick(h, step);
    convoyTick(h, this.orbit.state, this.free, step);
    jobsTick(h, step);
    const sim = this.orbit.factory.machines;
    if (gridTick(h, this.orbit.state, sim.all, r, step, this.meter, (id) => sim.touch(id)) > 0) this.note("corona");
    const names = () => [...this.orbit.players.values()].filter((p) => p.joined).map((p) => p.info.name);
    const beams = [...sim.all.values()].filter((m) => m.type === "beam_receiver").length;
    if ((this.free || sim.industry.level >= projects.length) && dawnTick(h, step, names, beams, this.free) === "done")
      this.note("dawn");
    if (h.supplied > 0 && h.base.filter((b) => b.kind === "anchor").length >= 2 && stability(h.base, r) >= 0.75)
      this.note("umbra");
    this.publish();
  }
  private publish() {
    this.deps.broadcast({ t: "singularity", state: this.state });
  }
}
