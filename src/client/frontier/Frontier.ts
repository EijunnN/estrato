import * as THREE from "three";
import { altDef } from "../../shared/capsules/alts";
/** What a frame needs from the session. */
import { type TechState, techDone } from "../../shared/data/tech";
import { t } from "../../shared/i18n/t";
import type { Inventory, MachineState } from "../../shared/net/protocol";
import { Soundscape } from "../audio/feel/soundscape";
import { CapsuleViews } from "../capsules/CapsuleViews";
import { capsulePrompt } from "../capsules/capsulePrompt";
import { chooseAlt } from "../capsules/offer";
import { AnomalyField } from "../gravity/AnomalyField";
import { type GravityFrame, GravityWorld } from "../gravity/GravityWorld";
import type { Machines } from "../machines/Machines";
import { OilFields } from "../petro/OilFields";
import { BotSwarm } from "../robots/BotSwarm";
import { JobGhosts } from "../robots/JobGhosts";
import { zoneRing } from "../robots/zoneRing";
import type { ToolDeps } from "../session/tools";
import type { InteractPrompt } from "../systems/Interaction";
import { FRONTIER_ANCHORS } from "./frontierModels";
import { frontier } from "./frontierState";

interface Frame {
  map: { monitor: { alerts: import("../control/Monitor").Alert[] } };
  gear: import("../../shared/net/protocol").GearState;
  player: { pos: { x: number; z: number } };
  build: { active: boolean; group: THREE.Group };
}

/**
 * The v24 world on the client: crashed capsules, the mini-drone swarm and the ghosts of robot jobs, kept up to date
 * from the network together with the shared state pages read (frontierState.ts).
 */
export class Frontier {
  readonly group = new THREE.Group();
  readonly capsules: CapsuleViews;
  readonly swarm: BotSwarm;
  readonly ghosts = new JobGhosts();
  readonly gravity: GravityWorld;
  readonly anomalies: AnomalyField;
  readonly oil: OilFields;
  private readonly ring = zoneRing();
  private sounds: Soundscape;
  private choosing = false;

  constructor(
    private readonly d: ToolDeps,
    machines: Machines,
    scanner: { age: number },
    taken: ReadonlySet<number> = new Set(),
  ) {
    this.sounds = new Soundscape(d, machines);
    const { net, scene, welcome: w } = d;
    frontier.alts = new Set(w?.alts ?? []);
    frontier.capsules = new Map((w?.capsules ?? []).map((c) => [c.id, c]));
    frontier.jobs = [...(w?.robots ?? [])];
    frontier.requests = [];
    frontier.machine = (id: number): MachineState | undefined => machines.placed.get(id)?.state;
    this.capsules = new CapsuleViews(scene.ground, scene.colliders, scanner, machines);
    const dock = (tower: number, out: THREE.Vector3) => {
      const p = machines.placed.get(tower);
      if (p) out.copy(p.view.group.position).add(FRONTIER_ANCHORS.roboportDock);
      return !!p;
    };
    this.swarm = new BotSwarm(dock, (at, up) => scene.particles.zipSparks(at, up, true));
    this.ghosts.set(frontier.jobs);
    this.anomalies = new AnomalyField(scene.world, taken, scanner);
    this.oil = new OilFields(scene.world, scanner);
    this.gravity = new GravityWorld(machines, (x, z) => scene.ground.height(x, z));
    this.group.add(
      this.capsules.group,
      this.swarm.group,
      this.ghosts.group,
      this.ring,
      this.gravity.group,
      this.anomalies.group,
      this.oil.group,
    );
    net.on("capsules", ({ list }) => {
      for (const c of list) {
        const prev = this.capsules.state(c.id);
        const site = this.capsules.marks(d.player.pos).find((s) => s.id === c.id);
        if (site && c.open && !prev.open) {
          for (const [i, f] of [370, 554, 740, 932].entries()) d.audio.tone(f, 0.72, 0.19, "sine", site, i * 0.084);
        } else if (site && c.fed && !prev.fed)
          d.audio.burst({ type: "bandpass", freq: 170, sweepTo: 1720, dur: 1.2, gain: 0.32, attack: 0.9, pos: site });
        frontier.capsules.set(c.id, c);
      }
    });
    net.on("alts", ({ list, by, recipe }) => {
      frontier.alts = new Set(list);
      if (recipe)
        d.toast(
          t("plantMore.altUnlocked", { by: by ?? t("plantMore.team"), name: altDef(recipe)?.name ?? recipe }),
          "#ffc04a",
        );
      if (recipe) d.audio.ui("unlock");
    });
    net.on("capsule_result", ({ ok, reason }) => {
      if (!ok) d.audio.ui("error");
      if (reason) d.toast(reason, ok ? "#6dffb0" : "#ff6a50");
    });
    net.on("robot_jobs", ({ list }) => {
      const fresh = new Set(list.map((j) => j.id));
      frontier.jobs = [...frontier.jobs.filter((j) => !fresh.has(j.id)), ...list];
      this.ghosts.set(list);
    });
    net.on("robot_piece", ({ job, piece, ok }) => {
      const j = frontier.jobs.find((o) => o.id === job);
      if (j && !j.done.includes(piece) && !j.failed.includes(piece)) (ok ? j.done : j.failed).push(piece);
      this.ghosts.piece(job, piece);
      const at = j?.pieces[piece];
      if (at && ok) d.audio.gear(j.mode === "build" ? "build" : "dismantle", { x: at.x, y: at.y + 1, z: at.z });
    });
    net.on("robot_end", ({ job, reason }) => {
      const j = frontier.jobs.find((o) => o.id === job);
      frontier.jobs = frontier.jobs.filter((o) => o.id !== job);
      this.ghosts.end(job);
      if (j) d.toast(reason ?? t("plantMore.jobDone", { name: j.name }), reason ? "#ffc04a" : "#6dffb0");
    });
    net.on("robot_fly", (m) => this.swarm.fly(m));
    net.on("robot_requests", ({ list }) => {
      frontier.requests = list;
    });
    net.on("robot_result", ({ ok, reason }) => {
      if (!ok) d.audio.ui("error");
      d.toast(reason ?? t(ok ? "plantMore.jobQueued" : "plantMore.botsCant"), ok ? "#6dffb0" : "#ff6a50");
    });
  }

  /** Looking at a capsule within reach: what E does there (and do it when pressed); null when not looking at one. */
  offer(
    eye: THREE.Vector3,
    fwd: THREE.Vector3,
    s: Frame & { inventory: Inventory },
    pressed: boolean,
  ): InteractPrompt | null {
    const site = this.capsules.aimed(eye, fwd, s.player.pos);
    if (!site) return null;
    const state = this.capsules.state(site.id);
    const o = capsulePrompt(site, state, s.inventory);
    const net = this.d.net;
    if (pressed && o.send) net.send(o.send);
    if (pressed && o.choose && !this.choosing) {
      this.choosing = true;
      chooseAlt(state.offer).then((recipe) => {
        this.choosing = false;
        if (recipe) net.send({ t: "capsule_pick", id: site.id, recipe });
      });
    }
    return o.prompt;
  }

  update(dt: number, s: Frame & GravityFrame & { tech: TechState }) {
    this.capsules.update(dt, s.player.pos);
    this.gravity.update(dt, s);
    this.anomalies.update(dt, s.player.pos);
    this.oil.update(dt, s.player.pos, techDone(s.tech, "oil_survey"));
    this.swarm.update(dt);
    this.sounds.update(this.capsules, this.swarm, s.map.monitor.alerts, !!s.gear.face);
    this.ghosts.update(dt);
    // The roboport being placed carries its zone (frontierFx marks its hologram).
    const holo = s.build.active ? s.build.group.children.find((o) => o.userData.zone) : undefined;
    this.ring.visible = !!holo;
    if (holo) this.ring.position.copy(holo.position);
  }
}
