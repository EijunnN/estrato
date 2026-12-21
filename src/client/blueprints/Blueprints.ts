import type { Blueprint } from "../../shared/blueprints/blueprint";
import { decodeBlueprint, encodeBlueprint, MAX_CODE_LENGTH } from "../../shared/blueprints/codec";
import { t } from "../../shared/i18n/t";
import { cue } from "../audio/feel/cues";
import type { Input } from "../core/Input";
import { previewReady } from "../machines/machineLibrary";
import type { Session } from "../session/Session";
import type { ToolDeps } from "../session/tools";
import { groundAim } from "../world/groundAim";
import { CaptureMode } from "./CaptureMode";
import { entry } from "./entry";
import { StampMode } from "./StampMode";

const uuid = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(4)), (v) => v.toString(16).padStart(8, "0")).join("");
export class Blueprints {
  list: Blueprint[];
  selected = "";
  scroll = 0;
  costScroll = 0;
  confirm = "";
  private mode?: CaptureMode | StampMode;
  constructor(private d: ToolDeps) {
    this.list = d.welcome?.blueprints ?? [];
    d.net.on("blueprints", ({ list }) => {
      this.list = list;
      const mode = this.mode;
      if (
        mode instanceof StampMode &&
        JSON.stringify(mode.bp) !== JSON.stringify(list.find((p) => p.id === mode.bp.id))
      )
        this.stop();
    });
    d.net.on("bp_result", ({ ok, reason, placed, robots }) => {
      if (ok && placed) cue(d.audio, "stamp");
      if (this.mode instanceof StampMode) {
        this.mode.pending = false;
        if (placed || (ok && robots)) this.stop();
      }
      const done = t(robots ? "fieldMore.bbOrdered" : "fieldMore.bbUpdated");
      const message = reason ?? (placed ? t("fieldMore.bbInstalled", { n: placed }) : done);
      d.toast(message, ok ? "#6dffb0" : "#ff6a50");
    });
  }
  get locked() {
    return this.mode instanceof StampMode && this.mode.nudge.locked;
  }
  get active() {
    return !!this.mode;
  }
  get current() {
    return this.list.find((p) => p.id === this.selected) ?? this.list[0];
  }
  stop() {
    if (!this.mode) return;
    this.mode.group.removeFromParent();
    this.mode.dispose();
    this.mode = undefined;
  }
  start(blueprint?: Blueprint) {
    this.stop();
    if (blueprint?.machines.some((m) => !previewReady(m.type)))
      return this.d.toast(t("lobbyMore.loadAssets"), "#81ffed");
    this.mode = blueprint
      ? new StampMode(blueprint)
      : new CaptureMode(async (bp) => {
          this.stop();
          const name = await entry(t("fieldMore.bbName"), 32);
          if (name) this.save({ ...bp, name });
        });
    this.d.stage.add(this.mode.group);
  }
  private save(bp: Blueprint) {
    this.selected = uuid();
    this.costScroll = 0;
    this.scroll = Math.max(0, this.list.length - 5);
    this.d.net.send({ t: "bp_save", bp: { ...bp, id: this.selected } });
  }
  async import() {
    const raw = await entry(t("fieldMore.bbImport"), MAX_CODE_LENGTH);
    if (!raw) return;
    const decoded = decodeBlueprint(raw);
    if (decoded.ok) this.save(decoded.bp);
    else this.d.toast(decoded.reason, "#ff6a50");
  }
  async copy(bp: Blueprint) {
    const code = encodeBlueprint(bp);
    try {
      await navigator.clipboard.writeText(code);
      this.d.toast(t("fieldMore.bbCopied"), "#6dffb0");
    } catch {
      await entry(t("fieldMore.bbCode"), MAX_CODE_LENGTH, code, true);
    }
  }
  delete(bp: Blueprint) {
    if (this.confirm === bp.id) this.d.net.send({ t: "bp_delete", id: bp.id });
    this.confirm = this.confirm === bp.id ? "" : bp.id;
  }
  update(s: Session, input: Input) {
    if (input.pressed("secondary") || input.pressed("escape") || !input.locked) this.stop();
    if (!this.mode) return null;
    const { camera, scene } = this.d;
    const aim = groundAim(camera, scene.ground, s.player.pos, s.machines.floors);
    const label =
      this.mode instanceof CaptureMode
        ? this.mode.update(s, scene.world, aim, input.pressed("primary"))
        : this.mode.update(s, scene, aim, input);
    return { key: t("fieldUi.keyClick"), label };
  }
}
