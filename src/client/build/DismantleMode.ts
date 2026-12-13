import * as T from "three";
import { key, LIMIT, type Target } from "../../shared/build/dismantle";
import { cue } from "../audio/feel/cues";
import type { Input } from "../core/Input";
import type { Session } from "../session/Session";
import type { ToolDeps } from "../session/tools";
import { HoldRemoval, preview } from "./HoldRemoval";
import { category, pick, siteOf } from "./targets";

export class DismantleMode {
  active = false;
  readonly hold: HoldRemoval;
  private selected = new Map<string, Target>();
  private filter?: string;
  private skip?: string;
  private summary = "";
  private refresh = 0;
  private group = new T.Group();
  private pending = false;
  constructor(private d: ToolDeps) {
    this.hold = new HoldRemoval(d);
    d.stage.add(this.group);
    d.net.on("precision_result", ({ ok, reason, action }) => {
      const single = action === "mass_dismantle" && this.hold.pending;
      if (single) this.hold.finish(ok);
      if (ok) cue(d.audio, action);
      if (action === "mass_dismantle") {
        this.pending = false;
        if (ok) this.stop();
      }
      d.toast(
        reason ??
          {
            mass_dismantle: single ? "Pieza recuperada" : "Lote recuperado",
            structure_swap: "Pieza reemplazada",
            build_inline: "Distribuidor conectado",
          }[action],
        ok ? "#66efc1" : "#ff8256",
      );
    });
  }
  stop() {
    this.hold.cancel();
    this.active = false;
    this.filter = undefined;
    this.skip = undefined;
    this.selected.clear();
    this.group.clear();
    this.summary = "";
    document.querySelector("#crosshair")?.classList.remove("salvage");
  }
  get waiting() {
    return this.pending || this.hold.pending;
  }
  start() {
    if (this.pending || this.hold.pending) return;
    this.hold.cancel();
    this.active = true;
    document.querySelector("#crosshair")?.classList.add("salvage");
  }
  update(s: Session, input: Input, o: T.Vector3, d: T.Vector3) {
    if (input.pressed("secondary") || input.pressed("escape") || !input.locked) {
      this.stop();
      return null;
    }
    if (this.pending) return { key: "X", label: "Recuperando lote…" };
    if (input.pressed("rotate") && this.selected.size) {
      // R: the mini-drones take the lot down into the storages of their zone (the server checks a tower covers it).
      this.d.net.send({ t: "robot_dismantle", targets: [...this.selected.values()] });
      this.stop();
      return null;
    }
    if (input.pressed("interact") || input.pressed("dismantle")) {
      if (!this.selected.size) {
        this.stop();
        return null;
      }
      this.pending = true;
      this.d.net.send({ t: "mass_dismantle", targets: [...this.selected.values()] });
      return null;
    }
    const hit = pick(s, o, d);
    const first = hit ?? this.selected.values().next().value;
    if (input.pressed("inspect")) this.filter = this.filter || !first ? undefined : category(first, s);
    const label = hit ? category(hit, s) : undefined;
    const sweep = input.down("sweep") || input.down("primary");
    if (!sweep) this.skip = undefined;
    if (hit && (!this.filter || label === this.filter)) {
      const id = key(hit);
      if (input.pressed("primary") && this.selected.has(id)) {
        this.selected.delete(id);
        this.skip = id;
        this.refresh = 0;
      } else if (
        (input.pressed("primary") || (sweep && id !== this.skip)) &&
        !this.selected.has(id) &&
        this.selected.size < LIMIT
      ) {
        this.selected.set(id, hit);
        this.refresh = 0;
      }
    }
    if (this.selected.size === 0) {
      this.group.clear();
      this.summary = "";
    } else if (performance.now() >= this.refresh) {
      this.refresh = performance.now() + 250;
      const site = siteOf(s);
      for (const [id, t] of this.selected) if (!site[t.kind].has(t.id)) this.selected.delete(id);
      this.summary = preview(s, [...this.selected.values()], this.group, this.d, site);
    }
    const filter = this.filter ? `Solo ${this.filter}` : (label ?? "Todos");
    return {
      key: "X",
      label: `DESMONTAJE · ${this.selected.size}/40 · ${filter} · ${this.summary}`,
      subtitle: "Clic marcar · Ctrl barrer · F filtro · E / X confirmar · R con robots · Clic der. salir",
    };
  }
}
