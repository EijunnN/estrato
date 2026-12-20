import * as THREE from "three";
import { nextTier } from "../../shared/build/families";
import { BELT_ITEM, BELT_TIERS, type BeltTier, beltRank, beltTier } from "../../shared/data/ports";
import type { BeltState, Inventory, MachineState } from "../../shared/net/protocol";
import type { RouteStyle } from "../../shared/routing/route";
import type { BeltPath } from "../../shared/rules/beltCurve";
import { BELT, portEnd, portTaken } from "../../shared/rules/belts";
import type { WorldGen } from "../../shared/world/worldgen";
import type { Audio } from "../audio/Audio";
import { cue } from "../audio/feel/cues";
import type { Input } from "../core/Input";
import { SupportHeight } from "../elevation/SupportHeight";
import type { Machines } from "../machines/Machines";
import type { NetClient } from "../net/NetClient";
import type { PlayerController } from "../player/PlayerController";
import type { InteractPrompt } from "../systems/Interaction";
import { groundAim } from "../world/groundAim";
import type { Ground } from "../world/streaming/Ground";
import { BeltPreview } from "./BeltPreview";
import type { Belts } from "./Belts";
import { layPrompt, startPrompt, takeUpPrompt, variantHint } from "./beltPrompts";
import {
  aimPort,
  type BeltTarget,
  freePorts,
  layMsg,
  nearestPort,
  type PortRef,
  portKind,
  portTarget,
  stacksOn,
  supportTarget,
} from "./beltTargets";
import { PortHighlights } from "./PortHighlights";

/** Machines and belts can be picked from this far; ports are highlighted this far from the player. */
const PICK_REACH = BELT.MAX_SPAN + 6;
const SHOW_PORTS = 40;
/** A support's output port (MACHINES.support.ports). */
const SUPPORT_OUT = 1;
export class BeltMode {
  active = false;
  prompt: InteractPrompt | null = null;
  readonly group = new THREE.Group();
  private from: { id: number; port: number } | null = null;
  /** A span is under way (its first end picked): until then E on a machine opens it instead (playFrame). */
  get midSpan() {
    return this.from !== null;
  }
  /** The belt being laid: 1 plain, 2 Mk2, 3 a gravitational conduit. */
  tier: BeltTier = 1;
  /** How the next belt runs: T switches. */
  style: RouteStyle = "curve";
  /** How high a new support goes (Shift + wheel, Page Up / Down). */
  readonly height = new SupportHeight();
  private readonly preview: BeltPreview;
  private readonly beacons = new PortHighlights();
  private readonly o = new THREE.Vector3();
  private readonly d = new THREE.Vector3();
  constructor(
    private readonly camera: THREE.Camera,
    private readonly world: WorldGen,
    private readonly ground: Ground,
    private readonly machines: Machines,
    private readonly belts: Belts,
    private readonly player: PlayerController,
    private readonly net: NetClient,
    private readonly audio: Audio,
    private readonly inventory: () => Inventory,
    private readonly felled: (tree: number) => boolean,
  ) {
    this.preview = new BeltPreview(ground);
    this.group.add(this.preview.group, this.beacons.group);
  }

  /** Start laying belt (of `tier`, else the kind last used if the player has it), optionally from a machine's port. */
  start(from: number | null = null, port: number | null = null, tier?: BeltTier) {
    this.active = true;
    this.from = from !== null && port !== null ? { id: from, port } : null;
    const inv = this.inventory();
    const have = (t: BeltTier) => (inv[BELT_ITEM[t]] ?? 0) > 0;
    this.tier = tier ?? (have(this.tier) ? this.tier : (BELT_TIERS.find(have) ?? this.tier));
  }

  stop() {
    this.active = false;
    this.from = null;
    this.prompt = null;
    this.preview.hide();
    this.beacons.hide();
  }

  /** The server laid a belt: carry on from the support it ended on, or pick a new start. */
  laid(end?: number) {
    if (this.active) this.from = end === undefined ? null : { id: end, port: SUPPORT_OUT };
  }

  update(input: Input, dt: number) {
    if (!this.active) return;
    if (input.pressed("secondary")) return this.stop();
    if (input.pressed("rotate")) {
      this.tier = nextTier(this.tier, this.inventory()) ?? this.tier; // the kinds carried: 1 → 2 → 3 → 1
      this.audio.ui("click");
    }
    if (input.pressed("mark")) {
      this.style = this.style === "straight" ? "curve" : "straight";
      this.audio.ui("click");
    }
    if (this.height.update(input)) this.audio.ui("click");
    this.camera.getWorldPosition(this.o);
    this.camera.getWorldDirection(this.d);
    const belts = [...this.belts.states()];
    const source = this.source(belts);
    // From an output the belt goes to an input, and the other way round (the server puts it the right way).
    const want = source ? (portKind(source) === "out" ? "in" : "out") : undefined;
    const mouth = aimPort(this.machines.footprints(), this.world, this.o, this.d, want, PICK_REACH);
    const hit = this.machines.aimHit(this.o, this.d, PICK_REACH);
    const aimed = mouth?.machine ?? hit?.machine ?? null;
    const p = this.player.pos;
    this.beacons.show(freePorts(this.machines.footprints(), belts, this.world, p.x, p.z, SHOW_PORTS, want), dt);
    // A belt in front of the machine under the crosshair can be taken up (not one behind it, or a mouth).
    if (!mouth && this.takeUp(input, hit?.t ?? PICK_REACH)) return;
    if (!source || !want) return this.pickStart(input, aimed, belts);
    const inv = this.inventory();
    let target: BeltTarget | null = null;
    const port = aimed && aimed.id !== source.machine.id ? nearestPort(aimed, this.o, this.d, this.world, want) : null;
    const on = want === "in" && stacksOn(aimed, source, belts, this.height.rise) ? aimed : null;
    const blocked = this.belts.obstruction();
    if (aimed && port !== null && !on)
      target = portTarget(this.world, source, { machine: aimed, port }, belts, inv, this.tier, this.style, blocked);
    else if ((!aimed || on) && want === "in" && (inv.belt ?? 0) > 0) target = this.supportAt(source, belts, inv, on);
    const path = target?.check.path ?? this.loosePath(source);
    this.preview.show(path, target?.check.ok ?? false, target?.kind === "support" ? target : null, dt, this.tier);
    this.prompt = layPrompt(source, want, target, on ? null : aimed, inv, this.tier, this.style);
    if (!input.pressed("primary") || !target) return;
    this.audio.ui(target.check.ok ? "click" : "error");
    if (!target.check.ok) return;
    this.net.send(layMsg(source, target, this.tier, this.style));
  }

  /** A new support where the crosshair meets the ground (raised to the set height), or stacked on `on`'s column. */
  private supportAt(source: PortRef, belts: BeltState[], inv: Inventory, on: MachineState | null): BeltTarget {
    const at = groundAim(this.camera, this.ground, this.player.pos, this.machines.floors, this.o, this.d);
    const [floors, machines, felled] = [this.machines.floors, [...this.machines.footprints()], this.felled];
    const ctx = { belts, inv, player: this.player.pos, machines, floors, felled, tier: this.tier, style: this.style };
    const blocked = this.belts.obstruction();
    return supportTarget(this.world, source, at.x, at.z, { ...ctx, blocked, rise: this.height.rise, on });
  }

  /** The start picked so far, if its machine still stands and its port is still free. */
  private source(belts: Parameters<typeof portTaken>[0]): PortRef | null {
    const m = this.from === null ? undefined : this.machines.placed.get(this.from.id)?.state;
    if (!m || !this.from || portTaken(belts, m.id, this.from.port)) this.from = null;
    return m && this.from ? { machine: m, port: this.from.port } : null;
  }

  /** No start yet: point at a free port (either kind) of a machine to begin there. */
  private pickStart(input: Input, aimed: MachineState | null, belts: Parameters<typeof portTaken>[0]) {
    this.preview.hide();
    const port = aimed ? nearestPort(aimed, this.o, this.d, this.world) : null;
    const taken = !!aimed && port !== null && portTaken(belts, aimed.id, port);
    const next = nextTier(this.tier, this.inventory());
    if (!aimed && next && input.pressed("interact")) {
      this.tier = next;
      cue(this.audio, "variant");
    }
    this.prompt = startPrompt(aimed, port, taken, this.inventory(), this.tier);
    if (!aimed && next) this.prompt.subtitle = variantHint(this.tier, this.inventory());
    if (aimed && port !== null && !taken && input.pressed("primary")) {
      this.from = { id: aimed.id, port };
      this.audio.ui("click");
    }
  }

  /** E on a belt under the crosshair (nearer than `reach`) takes it up, a click upgrades it; true while aimed at. */
  private takeUp(input: Input, reach: number): boolean {
    const b = this.belts.aim(this.o, this.d, reach);
    if (!b) return false;
    this.preview.hide();
    const inv = this.inventory();
    this.prompt = takeUpPrompt(b, this.tier, inv);
    if (input.pressed("interact")) this.net.send({ t: "unbelt", belt: b.id });
    else if (input.pressed("primary") && beltRank(this.tier) > beltRank(beltTier(b.tier))) {
      const ok = (inv[BELT_ITEM[this.tier]] ?? 0) >= b.cost;
      this.audio.ui(ok ? "click" : "error");
      if (ok) this.net.send({ t: "upgradeBelt", belt: b.id, tier: this.tier });
    }
    return true;
  }

  /** Nothing to connect to: the belt hangs toward a point a few meters ahead. */
  private loosePath(source: PortRef): BeltPath | null {
    const a = portEnd(source.machine, source.port, this.world);
    if (!a) return null;
    const x = this.o.x + this.d.x * 6;
    const z = this.o.z + this.d.z * 6;
    return Math.hypot(x - a.x, z - a.z) < 1 ? null : this.belts.pathTo(a, x, a.y, z);
  }
}
