import { altOffer, altUnlocked, isAlt } from "../../shared/capsules/alts";
import {
  type CapsuleClientMsg,
  type CapsuleState,
  freshCapsule,
  partsDone,
  partsNeeded,
  powerDone,
} from "../../shared/capsules/capsule";
import { CAPSULES, type CapsuleSite, CapsuleSites } from "../../shared/capsules/sites";
import { ITEMS } from "../../shared/data/items";
import type { ClientMsg } from "../../shared/net/protocol";
import type { BuildDeps } from "../machines/BuildSystem";
import type { MachineSim } from "../machines/MachineSim";
import type { ServerPlayer } from "../state/players";
import { cleanCapsule, socketFor } from "./capsuleSave";

export interface CapsuleSave {
  capsules: CapsuleState[];
  alts: string[];
}

/**
 * Crashed capsules (shared/capsules): the team hands over the parts a wreck asks for, or feeds its socket from a
 * powered pole next to it for a few seconds in a row (a real load on that network), or both; then its black box opens
 * for the whole room and anyone picks one of the alternative recipes it offers, unlocked for the colony at once.
 */
export class CapsuleSystem {
  readonly sites: CapsuleSites;
  readonly alts = new Set<string>();
  private readonly states = new Map<number, CapsuleState>();
  private readonly dirty = new Set<number>();
  private flushIn = 0;

  constructor(
    private readonly d: BuildDeps,
    private readonly sim: () => MachineSim,
    private readonly sandbox: () => boolean,
  ) {
    this.sites = new CapsuleSites(d.world);
  }

  handles(msg: ClientMsg): msg is CapsuleClientMsg {
    return msg.t === "capsule_give" || msg.t === "capsule_power" || msg.t === "capsule_pick";
  }

  handle(p: ServerPlayer, msg: CapsuleClientMsg) {
    const site = this.sites.site(msg.id);
    const far = site && Math.hypot(p.state.x - site.x, p.state.z - site.z) > CAPSULES.REACH + 2;
    const why = !site
      ? "Esa cápsula no existe"
      : far
        ? "Acércate más a la cápsula"
        : msg.t === "capsule_give"
          ? this.give(p, site)
          : msg.t === "capsule_power"
            ? this.plug(site)
            : this.pick(p, site, msg.recipe);
    this.d.send(p, { t: "capsule_result", ok: !why, ...(why ? { reason: why } : {}) });
  }

  /** May the colony use this recipe? */
  allowed(recipe: string): boolean {
    return altUnlocked(recipe, this.alts, this.sandbox());
  }

  state(id: number): CapsuleState {
    const s = this.states.get(id) ?? freshCapsule(id);
    this.states.set(id, s);
    return s;
  }

  /** Hand over what the capsule still asks for, as much as the player carries; null when something moved. */
  give(p: ServerPlayer, site: CapsuleSite): string | null {
    const s = this.state(site.id);
    if (s.open) return "Su caja negra ya está abierta";
    let moved = 0;
    for (const [item, need, got] of partsNeeded(site, s)) {
      const n = Math.min(need - got, p.inventory[item] ?? 0);
      if (n <= 0) continue;
      p.inventory[item] = (p.inventory[item] ?? 0) - n;
      s.given[item] = got + n;
      moved += n;
    }
    if (!moved) {
      const lacks = partsNeeded(site, s).filter(([, need, got]) => got < need);
      if (!lacks.length) return "Ya tiene sus piezas: ahora necesita energía";
      return `No llevas lo que pide: ${lacks.map(([i, need, got]) => `${need - got} × ${ITEMS[i].name}`).join(", ")}`;
    }
    this.d.syncInventory(p);
    this.settle(site, s);
    return null;
  }

  /** Plug its socket into the nearest machine on a power network within reach (again: unplug); null when done. */
  plug(site: CapsuleSite): string | null {
    const s = this.state(site.id);
    if (s.open) return "Su caja negra ya está abierta";
    if (!site.kw) return "Esta cápsula no pide energía: entrégale sus piezas";
    if (powerDone(site, s)) return "Ya está cargada: ahora necesita sus piezas";
    if (s.link !== undefined) {
      this.unplug(s);
      return null;
    }
    const best = socketFor(this.sim().all.values(), site);
    if (best === undefined) return `Tiende un cable hasta un poste a menos de ${CAPSULES.LINK} m de la cápsula`;
    s.link = best;
    this.sim().loads.set(best, site.kw);
    this.dirty.add(s.id);
    return null;
  }

  /** Pick one of the recipes an open black box offers ("core": none was left, take its Stratic Core). */
  pick(p: ServerPlayer, site: CapsuleSite, recipe: unknown): string | null {
    const s = this.state(site.id);
    if (!s.open) return "La caja negra sigue cerrada";
    if (s.pick) return "El equipo ya eligió la receta de esta cápsula";
    s.offer = s.offer.filter((id) => !this.alts.has(id)); // another capsule may have given one of them since
    if (!s.offer.length) {
      if (!this.d.fits(p, [["overclock_core", 1]])) return "Inventario lleno";
      this.d.give(p, "overclock_core", 1);
      s.pick = "core";
    } else {
      if (typeof recipe !== "string" || !s.offer.includes(recipe)) return "Esa receta ya no está en la oferta";
      s.pick = recipe;
      this.alts.add(recipe);
      this.d.broadcast({ t: "alts", list: [...this.alts], by: p.info.name, recipe });
    }
    this.d.broadcast({ t: "capsules", list: [s] });
    return null;
  }

  /** Feed the plugged sockets: full power charges them, less drains what they had. */
  tick(dt: number) {
    const sim = this.sim();
    for (const s of this.states.values()) {
      if (s.link === undefined) continue;
      const site = this.sites.site(s.id);
      const m = sim.all.get(s.link);
      if (!site || !m) {
        this.unplug(s);
        continue;
      }
      const fed = sim.fed(s.link) >= 0.98;
      const before = Math.floor(s.charge * 2);
      s.charge = fed ? s.charge + dt : Math.max(0, s.charge - dt * 2);
      if (fed !== !!s.fed || Math.floor(s.charge * 2) !== before) this.dirty.add(s.id);
      s.fed = fed;
      if (powerDone(site, s)) {
        this.unplug(s);
        this.settle(site, s);
      }
    }
    this.flushIn -= dt;
    if (this.flushIn > 0 || !this.dirty.size) return;
    this.flushIn = 0.25;
    this.d.broadcast({ t: "capsules", list: [...this.dirty].map((id) => this.state(id)) });
    this.dirty.clear();
  }

  list(): CapsuleState[] {
    return [...this.states.values()];
  }

  save(): CapsuleSave {
    return {
      capsules: this.list().map(({ link, fed, ...s }) => ({ ...s, given: { ...s.given } })),
      alts: [...this.alts],
    };
  }

  /** A saved state, checked field by field (nothing before v24: every capsule closed, no alternative recipe). */
  load(saved: Partial<CapsuleSave> | undefined) {
    for (const id of Array.isArray(saved?.alts) ? saved.alts : []) if (isAlt(id)) this.alts.add(id);
    for (const raw of Array.isArray(saved?.capsules) ? saved.capsules : []) {
      const site = this.sites.site(raw?.id);
      if (site) Object.assign(this.state(site.id), cleanCapsule(site, raw, this.alts));
    }
  }

  private unplug(s: CapsuleState) {
    if (s.link !== undefined) this.sim().loads.delete(s.link);
    delete s.link;
    delete s.fed;
    this.dirty.add(s.id);
  }

  /** Open the black box once everything the capsule asks for is in. */
  private settle(site: CapsuleSite, s: CapsuleState) {
    if (!s.open && partsDone(site, s) && powerDone(site, s)) {
      this.unplug(s);
      s.open = true;
      s.offer = altOffer(this.d.world.seed, site.id, this.alts);
    }
    this.dirty.delete(s.id);
    this.d.broadcast({ t: "capsules", list: [s] });
  }
}
