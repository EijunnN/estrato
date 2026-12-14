import { Group, Mesh, MeshBasicMaterial, type Vector3 } from "three";
import { key, removal, type Target } from "../../shared/build/dismantle";
import { ITEMS, type ItemId } from "../../shared/data/items";
import { STRUCTURES } from "../../shared/data/structures";
import { t } from "../../shared/i18n/t";
import type { Input } from "../core/Input";
import type { Session } from "../session/Session";
import type { ToolDeps } from "../session/tools";
import { category, highlight, pick, siteOf } from "./targets";

export class HoldTimer {
  target?: Target;
  private since = 0;
  tick(hit: Target | undefined, pressed: boolean, now: number) {
    if (pressed) {
      this.target = hit;
      this.since = now;
    }
    if (!this.target || !hit || key(this.target) !== key(hit)) {
      this.target = undefined;
      return 0;
    }
    const progress = Math.min(1, (now - this.since) / 700);
    if (progress === 1) this.target = undefined;
    return progress;
  }
}

export function preview(s: Session, targets: Target[], group: Group, d: ToolDeps, site = siteOf(s)) {
  group.clear();
  if (targets.some((t) => !site[t.kind].has(t.id))) return "";
  const plan = removal(site, targets, d.scene.world);
  const back = Object.entries(plan.refund) as [ItemId, number][];
  for (const [kind, ids] of Object.entries(plan.ids))
    for (const id of ids) group.add(highlight(s, { kind: kind as Target["kind"], id }));
  return (
    back
      .slice(0, 4)
      .map(([i, n]) => `+${n} ${ITEMS[i].short}`)
      .join(", ") + (back.length > 4 ? " …" : "")
  );
}

export class HoldRemoval {
  private timer = new HoldTimer();
  private group = new Group();
  private summary = "";
  private refresh = 0;
  private flash = new Group();
  private glow = new MeshBasicMaterial({ transparent: true, depthWrite: false, color: 0x76fff4 });
  private until = 0;
  pending = false;
  constructor(private deps: ToolDeps) {
    deps.stage.add(this.group, this.flash);
  }
  cancel() {
    this.timer.target = undefined;
    if (!this.pending && this.group.children.length) this.group.clear();
  }
  finish(ok: boolean) {
    this.pending = false;
    if (ok) {
      this.flash.clear();
      for (const ghost of [...this.group.children]) this.flash.add(ghost);
      this.flash.traverse((o) => {
        if (o instanceof Mesh) o.material = this.glow;
      });
      this.until = performance.now() + 240;
    }
    this.group.clear();
  }
  frame() {
    if (!this.flash.children.length) return;
    const t = (this.until - performance.now()) / 240;
    if (t <= 0) this.flash.clear();
    else this.glow.opacity = t * t * 0.85;
  }
  update(s: Session, input: Input, o: Vector3, d: Vector3) {
    const pressed = input.pressed("secondary");
    if (input.pressed("interact") || input.pressed("dismantle")) return this.cancel();
    if (!pressed && !this.timer.target) return;
    if (
      !input.locked ||
      input.modal?.() ||
      !input.down("secondary") ||
      input.down("primary") ||
      input.pressed("escape")
    )
      return this.cancel();
    const hit = pick(s, o, d);
    const now = performance.now();
    const progress = this.timer.tick(hit, pressed, now);
    if (!hit || (!this.timer.target && progress !== 1)) return this.cancel();
    if (pressed || now >= this.refresh) {
      this.summary = preview(s, [hit], this.group, this.deps);
      this.refresh = now + 200;
      if (!this.group.children.length) return this.cancel();
    }
    if (progress === 1) {
      this.pending = true;
      this.deps.net.send({ t: "mass_dismantle", targets: [hit] });
    }
    const piece = hit.kind === "structure" ? s.structures.all.get(hit.id) : undefined;
    const name = piece ? STRUCTURES[piece.type].name : category(hit, s);
    const extra = this.group.children.length - 1;
    return {
      key: t("prompts.keyRight"),
      label: t("prompts.holdDismantle", {
        name: name ?? "",
        extra: extra ? t("prompts.holdLinked", { n: extra }) : "",
      }),
      subtitle: this.summary,
      progress,
    };
  }
}
