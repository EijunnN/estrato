import { DoubleSide, Mesh, MeshBasicMaterial, RingGeometry, Vector3 } from "three";
import type { CampaignState } from "../../../shared/campaign/phases";
import { ITEMS } from "../../../shared/data/items";
import { t } from "../../../shared/i18n/t";
import type { FirstJob } from "../../../shared/net/campaignMsgs";
import { pointAt } from "../../../shared/rules/beltCurve";
import type { Input } from "../../core/Input";
import type { Session } from "../../session/Session";
import type { OrbitalStation } from "../finale/OrbitalStation";
import { assignment } from "./assignment";
import { fault, firstRoute, lostPower } from "./line";
import { firstDelivery, recap } from "./progress";
import { SkyLink } from "./SkyLink";

export class FirstSignal {
  jobs: FirstJob[] = [];
  private sky?: SkyLink;
  private reply = false;
  private clock = 0;
  private sample = 0;
  private key: string;
  private returning = false;
  private stoppedId?: number;
  private seen = new Set<string>();
  private marker?: Mesh<RingGeometry, MeshBasicMaterial>;
  private direction = new Vector3();
  private target?: ReturnType<typeof firstRoute>;
  private until = 0;
  constructor(
    private s: Session,
    private input: Input,
    seed: number,
    station: OrbitalStation,
    private say: (text: string) => void,
  ) {
    this.key = JSON.stringify(["estrato.signal", seed, s.room, s.self.name]);
    if (s.tech.sandbox || s.campaign.phase !== 1) return;
    try {
      const raw = localStorage.getItem(this.key);
      this.returning = !!raw && (s.campaign.done.length > 0 || s.machines.placed.size > 0);
      if (this.returning) {
        const previous = JSON.parse(raw ?? "{}");
        this.seen = new Set(previous.seen);
        this.stoppedId = previous.stoppedId;
      }
    } catch {}
    this.sky = new SkyLink(station);
    if (!this.returning && !s.campaign.done.length) this.sky.start();
    s.net.on("firstCrew", ({ jobs }) => {
      const mine = (list: FirstJob[]) => list.find((j) => j.id === s.self.id)?.item;
      const item = mine(jobs);
      if (item !== mine(this.jobs) && s.campaign.phase === 1)
        s.toast(item ? t("hud.takeJob", { item: ITEMS[item].short }) : t("hud.noneJob"), "#81ffed");
      if (item) assignment.set(s, item);
      else assignment.delete(s);
      this.jobs = jobs;
    });
  }
  private remember() {
    try {
      localStorage.setItem(this.key, JSON.stringify({ seen: [...this.seen], stoppedId: this.stoppedId }));
    } catch {}
  }
  changed(next: CampaignState) {
    if (this.s.tech.sandbox || this.s.campaign.phase !== 1) return;
    if (next.phase !== 1) {
      this.sky?.close();
      fault.delete(this.s);
      assignment.delete(this.s);
      this.clear();
      return;
    }
    if (!firstDelivery(this.s.campaign, next)) return;
    this.reply = true;
  }
  private received() {
    this.reply = false;
    this.sky?.start(true);
    this.say(t("hud.firstLink"));
    for (const [i, hz] of [293.66, 440, 554.37, 659.25].entries())
      this.s.audio.tone(hz, 0.68, 0.045, "sine", undefined, i * 0.14);
  }
  update(dt: number) {
    const { s, input } = this;
    if (s.campaign.phase !== 1 || s.tech.sandbox) return;
    const active = input.locked && !input.modal?.() && !s.menu.isOpen;
    if (active && this.reply) this.received();
    this.sky?.update(dt, s.rig.camera, active);
    if (active && input.pressed("firstJob")) s.net.send({ t: "first_job" });
    if (this.marker) this.marker.visible = active;
    if (!active) return;
    this.clock += dt;
    if (this.target) this.follow(this.target);
    this.sample -= dt;
    if (this.sample > 0) return;
    this.sample = 0.32;
    const wasBack = this.returning;
    if (wasBack || fault.has(s) || s.campaign.done.includes("first_belt")) {
      this.returning = false;
      const ms = [...s.machines.footprints()];
      const offline = ms.filter(
        (m) => m.type === "smelter" && !m.powered && !m.standby && !m.tripped && !m.shed && !m.adrift,
      );
      const stopped = offline.find((m) => m.id === this.stoppedId) ?? offline[0];
      if (stopped?.id !== this.stoppedId) {
        this.stoppedId = stopped?.id;
        this.remember();
      }
      const issue = stopped && lostPower(stopped, ms, s.machines.cableStates());
      if (issue) fault.set(s, issue);
      else fault.delete(s);
      if (wasBack) this.say(recap(s.campaign, issue?.action));
    }
    if (!this.seen.has("joined")) {
      this.seen.add("joined");
      this.remember();
    }
    if (this.target || (this.seen.has("store") && this.seen.has("nexus"))) return;
    const route = firstRoute(s.belts.states(), (id) => s.machines.placed.get(id)?.state, this.seen);
    if (!route || !s.belts.laid.has(route.belt)) return;
    this.target = route;
    this.until = this.clock + 24;
    this.seen.add(route.store ? "store" : "nexus");
    this.remember();
    this.say(t(route.store ? "hud.inStore" : "hud.onLine"));
    this.marker = new Mesh(
      new RingGeometry(0.26, 0.293, 40),
      new MeshBasicMaterial({ color: 0x79ffeb, side: DoubleSide, depthWrite: false }),
    );
    this.marker.rotation.x = -Math.PI / 2;
    s.belts.group.add(this.marker);
    this.follow(route);
  }
  private follow(target: NonNullable<typeof this.target>) {
    const { belts } = this.s;
    const b = belts.laid.get(target.belt);
    const d = belts.items.distance(target.belt, target.id);
    if (!b || d === undefined || this.clock > this.until) return this.clear();
    const ring = this.marker!;
    pointAt(b.path, (d * b.path.length) / Math.max(0.001, b.state.length), ring.position, this.direction);
    ring.position.y += 0.13;
    ring.scale.setScalar(1 + 0.12 * Math.sin(this.clock * 6));
  }
  private clear() {
    this.target = undefined;
    this.marker?.removeFromParent();
    this.marker?.material.dispose();
    this.marker?.geometry.dispose();
    this.marker = undefined;
  }
}
