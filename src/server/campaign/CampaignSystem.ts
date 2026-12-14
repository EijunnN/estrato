import { LAUNCHED, OBJECTIVE_DONE, OBJECTIVES_MET, PHASE_BRIEF, READY_TO_LAUNCH } from "../../shared/campaign/comms";
import { type ContractTech, EXPANSION_PHASES, EXPANSIONS } from "../../shared/campaign/expansions";
import {
  type CampaignState,
  cargoStillNeeded,
  freshCampaign,
  LAST_PHASE,
  objectivesMet,
  phaseDef,
  phaseReady,
  sanitizeCampaign,
  selfSealing,
} from "../../shared/campaign/phases";
import { ITEMS, type ItemId } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { CAMPAIGN_KINDS, type CampaignClientMsg } from "../../shared/net/campaignMsgs";
import type { ClientMsg, MachineState, ServerMsg } from "../../shared/net/protocol";
import type { ServerPlayer } from "../state/players";
import { type CampaignWorld, deedsSeen, objectiveMet } from "./detect";

export interface CampaignDeps {
  send(p: ServerPlayer, msg: ServerMsg): void;
  broadcast(msg: ServerMsg): void;
  grantExpansion?(id: ContractTech): void;
  syncInventory(p: ServerPlayer): void;
  machine(id: number): MachineState | undefined;
  world(flags: readonly string[]): CampaignWorld;
}

/** Seconds between objective checks, and between progress updates while belts deliver. */
const CHECK = 1;
const FLUSH = 0.25;
/** How far from a nexus a player may deliver or launch (m past its radius). */
const USE_REACH = 4.5;

/** The room's co-op campaign. Objectives met stay met. */
export class CampaignSystem {
  state: CampaignState = freshCampaign();
  private checkIn = 0;
  private flushIn = 0;
  private dirty = false;

  constructor(private readonly d: CampaignDeps) {}

  handles(msg: ClientMsg): msg is CampaignClientMsg {
    return (CAMPAIGN_KINDS as readonly string[]).includes(msg.t);
  }

  handle(p: ServerPlayer, msg: CampaignClientMsg) {
    if (msg.t === "scanned") return this.note("scan");
    const nexus = this.nexusNear(p, msg.nexusId);
    const phase = this.state.phase + 1;
    if (nexus && msg.t === "phase_begin" && this.state.completed && EXPANSIONS[phase]) {
      this.state = { ...freshCampaign(), phase, flags: this.state.flags };
      this.d.grantExpansion?.(EXPANSIONS[phase].tech);
      this.say(PHASE_BRIEF[phase]!);
      return this.publish();
    }
    const why = !nexus
      ? "Acércate a un Nexo de investigación"
      : msg.t === "phase_launch"
        ? this.launch(p, nexus)
        : null;
    if (nexus && msg.t === "phase_deliver")
      this.contribute(p, typeof msg.item === "string" && msg.item in ITEMS ? msg.item : null);
    if (why) this.d.send(p, { t: "built", ok: false, reason: why });
  }

  /** A player joined: the briefing of the phase in play (or the final word). */
  greet(p: ServerPlayer) {
    const text = this.state.completed ? LAUNCHED[this.state.phase]! : PHASE_BRIEF[this.state.phase]!;
    this.d.send(p, { t: "comms", text });
  }

  needs(item: ItemId): number {
    return cargoStillNeeded(this.state, item);
  }

  /** One `item` that arrived by belt at a nexus; true if the cargo took it. */
  deliver(item: ItemId): boolean {
    if (this.needs(item) < 1) return false;
    this.add(item, 1);
    this.dirty = true;
    return true;
  }

  /** Hand the cargo what `p` carries of it (only `item`, or all of it). Returns how many units went in. */
  contribute(p: ServerPlayer, item: ItemId | null): number {
    const items = item ? [item] : (Object.keys(phaseDef(this.state).cargo) as ItemId[]);
    let moved = 0;
    for (const it of items) {
      const n = Math.min(p.inventory[it] ?? 0, this.needs(it));
      if (n <= 0) continue;
      p.inventory[it] = (p.inventory[it] ?? 0) - n;
      moved += this.add(it, n);
    }
    if (moved <= 0) {
      const what = item ? ITEMS[item].name : "ningún material";
      this.d.send(p, { t: "built", ok: false, reason: `El cargamento no necesita ${what} o no llevas` });
      return 0;
    }
    this.d.syncInventory(p);
    this.publish();
    return moved;
  }

  /** Seal and launch the phase in play from `nexus`; the reason it can't go, or null when it went up. */
  launch(p: ServerPlayer, nexus: MachineState): string | null {
    this.check();
    const s = this.state;
    if (s.completed) return "La campaña ya está completada";
    if (!objectivesMet(s)) return "Faltan objetivos operativos de la fase";
    if (!phaseReady(s)) return "El cargamento de fase no está completo";
    const phase = s.phase;
    if (phase >= LAST_PHASE) s.completed = true;
    else this.state = { ...freshCampaign(), phase: phase + 1, flags: s.flags };
    this.d.broadcast({ t: "phaseLaunched", phase, nexusId: nexus.id, by: p.info.name });
    this.say(LAUNCHED[phase]!);
    if (!this.state.completed) this.say(PHASE_BRIEF[this.state.phase]!);
    this.checkIn = 0;
    this.publish();
    return null;
  }

  tick(dt: number) {
    this.checkIn -= dt;
    if (this.checkIn <= 0) this.check();
    this.flushIn -= dt;
    if (this.dirty && this.flushIn <= 0) this.publish();
  }

  /** Look at the world now: deeds seen, objectives of the phase in play newly met. */
  check() {
    this.checkIn = CHECK;
    const s = this.state;
    if (s.completed) return;
    let changed = false;
    const w = this.d.world(s.flags); // reads s.flags live: deeds noted now count at once
    for (const f of deedsSeen(w)) changed = this.flag(f) || changed;
    for (const o of phaseDef(s).objectives) {
      if (s.done.includes(o.id) || !objectiveMet(o.id, w)) continue;
      s.done.push(o.id);
      this.say(OBJECTIVE_DONE[o.id]);
      if (objectivesMet(s)) this.say(phaseReady(s) ? READY_TO_LAUNCH : OBJECTIVES_MET);
      changed = true;
    }
    if (selfSealing(s)) this.say(LAUNCHED[s.phase]!);
    s.completed ||= selfSealing(s);
    if (changed) this.publish();
  }

  save(): CampaignState {
    return structuredClone(this.state);
  }

  load(saved: unknown) {
    this.state = sanitizeCampaign(saved);
    this.checkIn = 0;
  }

  record(deed: Parameters<typeof objectiveMet>[0]) {
    const phase = EXPANSION_PHASES.find((p) => p.objectives.some((o) => o.id === deed))?.n;
    if (this.state.phase === phase && !this.state.completed && this.flag(deed)) this.checkIn = 0;
  }
  private note(f: string) {
    if (this.flag(f)) this.check();
  }

  private flag(f: string): boolean {
    if (this.state.flags.includes(f)) return false;
    this.state.flags.push(f);
    return true;
  }

  private add(item: ItemId, n: number): number {
    const take = Math.min(n, this.needs(item));
    if (take <= 0) return 0;
    const before = phaseReady(this.state);
    this.state.cargo[item] = (this.state.cargo[item] ?? 0) + take;
    if (!before && phaseReady(this.state)) this.say(READY_TO_LAUNCH);
    return take;
  }

  private nexusNear(p: ServerPlayer, id: unknown): MachineState | null {
    const m = typeof id === "number" ? this.d.machine(id) : undefined;
    if (m?.type !== "nexus") return null;
    return Math.hypot(p.state.x - m.x, p.state.z - m.z) <= MACHINES.nexus.radius + USE_REACH ? m : null;
  }

  private say(text: string) {
    this.d.broadcast({ t: "comms", text });
  }

  private publish() {
    this.dirty = false;
    this.flushIn = FLUSH;
    this.d.broadcast({ t: "campaign", campaign: this.save() });
  }
}
