import * as THREE from "three";
import { onLocale } from "../../shared/i18n/locale";
import { damp } from "../../shared/util/math";
import type { Audio } from "../audio/Audio";
import { highlight } from "../aura/context";
import type { Input } from "../core/Input";
import { Codex } from "./codex/navigation";
import { HoloBackdrop } from "./glass/HoloBackdrop";
import { HoloBeam } from "./HoloBeam";
import { HoloPreview } from "./HoloPreview";
import { H, HoloUI, W } from "./HoloUI";
import { createCursorMaterial, createPanelMaterial } from "./holoMaterial";
import { ItemIcons } from "./ItemIcons";
import { drawChrome } from "./pages/chrome";
import {
  craftRefusal,
  type HoloAction,
  type HoloContext,
  type PageId,
  previewItem,
  type Selection,
} from "./pages/context";
import { FIRST_SELECTION } from "./pages/index";

/** Panel size and placement in camera space (m). */
const PW = 1.08;
const PH = (PW * H) / W;
const CENTER = new THREE.Vector3(0.03, 0.07, -0.62);
const CURSOR_SPEED = 1.5;
export type HoloData = Omit<HoloContext, "ui" | "sel" | "time">;

export class HoloMenu {
  readonly root = new THREE.Group();
  /** 0..1 how far the menu is open (drives the wrist raise). */
  openT = 0;
  onReplay?: (id: number) => void;
  isOpen = false;
  onAction: (a: NonNullable<HoloAction>) => void = () => {};
  guide = "";
  readonly book = new Codex();
  private readonly ui = new HoloUI();
  private readonly texture = new THREE.CanvasTexture(this.ui.canvas);
  readonly backdrop = new HoloBackdrop();
  private readonly panelMat = createPanelMaterial(this.texture, this.backdrop.uniforms);
  private readonly panel = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), this.panelMat);
  private readonly cursor = new THREE.Mesh(new THREE.PlaneGeometry(0.04, 0.04), createCursorMaterial());
  private readonly preview = new HoloPreview(0.15);
  private readonly beam = new HoloBeam();
  readonly sel: Selection = { ...FIRST_SELECTION };
  private readonly cur = new THREE.Vector2(W * 0.6, H * 0.45);
  private readonly lens = new THREE.Vector3();
  private message: { text: string; color: string; until: number } | null = null;
  private redrawIn = 0;
  private pinned = false;
  private time = 0;

  constructor(
    private readonly camera: THREE.Camera,
    private readonly projector: THREE.Object3D,
    private readonly audio: Audio,
    private readonly input: Input,
    gl: THREE.WebGLRenderer,
  ) {
    const icons = new ItemIcons(gl);
    this.ui.icons = (id) => icons.get(id);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.LinearFilter;
    this.panel.position.copy(CENTER);
    this.panel.rotation.x = 0.06;
    this.panel.renderOrder = 91;
    this.panel.add(this.cursor);
    this.preview.mount(this.panel, PW, PH);
    this.cursor.renderOrder = 93;
    this.root.add(this.panel, this.beam.mesh);
    this.root.visible = false;
    input.textSink = (e) => this.onKey(e);
    onLocale(() => (this.redrawIn = 0)); // a language change repaints the terminal at once
  }

  toggle() {
    if (this.isOpen) this.close();
    else if (this.input.locked) {
      this.isOpen = true;
      this.redrawIn = 0;
      this.audio.ui("open");
    }
  }

  togglePage(page: PageId) {
    if (!this.book.current && this.isOpen && this.sel.page === page) return this.close();
    this.book.reset();
    this.sel.page = page;
    this.redrawIn = 0;
    if (!this.isOpen) this.toggle();
  }

  openMachine(id: number) {
    this.book.reset();
    Object.assign(this.sel, { machine: id, page: "machine" });
    if (!this.isOpen) this.toggle();
    this.redrawIn = 0;
  }

  /** Debug/automation: open on a page without pointer lock (screenshots). */
  pin(page: PageId, cursorX = W * 0.6, cursorY = H * 0.45) {
    this.pinned = this.isOpen = true;
    this.book.reset();
    this.sel.page = page;
    this.cur.set(cursorX, cursorY);
    this.ui.hover = null;
    this.redrawIn = 0;
  }

  close() {
    if (!this.isOpen) return;
    this.book.reset();
    this.isOpen = this.pinned = false;
    Object.assign(this.sel, { searching: false, machine: null });
    if (this.sel.page === "machine") this.sel.page = "craft";
    this.audio.ui("close");
  }

  say(text: string, color = "#6dffb0") {
    this.message = { text, color, until: this.time + 3.5 };
    this.redrawIn = 0;
  }

  /** Per frame (after the view model is solved, so the projector is in place). */
  update(dt: number, data: HoloData) {
    this.time += dt;
    if (this.isOpen && !this.input.locked && !this.pinned) this.close();
    this.openT = damp(this.openT, this.isOpen ? 1 : 0, this.isOpen ? 7 : 11, dt);
    this.root.visible = this.openT > 0.01;
    if (!this.root.visible) return;
    const c: HoloContext = { ...data, ui: this.ui, sel: this.sel, time: this.time };
    if (this.isOpen) this.interact(c, dt);
    this.redrawIn -= dt;
    if (this.redrawIn <= 0) this.redraw(c);
    const open = Math.min(1, this.openT * 1.05);
    this.panelMat.uniforms.uOpen!.value = open;
    this.panelMat.uniforms.uTime!.value = this.time;
    this.panel.scale.set(0.75 + 0.25 * open, 1, 1);
    this.preview.group.visible = open > 0.6 && this.preview.showing;
    this.preview.update(dt);
    this.cursor.visible = this.isOpen;
    this.cursor.position.set((this.cur.x / W - 0.5) * PW, (0.5 - this.cur.y / H) * PH, 0.004);
    this.projector.getWorldPosition(this.lens);
    this.beam.set(this.camera.worldToLocal(this.lens), this.panel, PW * 0.84, PH, open, this.time);
  }

  private interact(c: HoloContext, dt: number) {
    const [mx, my] = this.input.consumePointer();
    const [dx, dy] = [mx * CURSOR_SPEED, my * CURSOR_SPEED];
    const { input } = this;
    const got = this.book.page(this.sel).pointer?.(c, {
      ...{ x: this.cur.x, y: this.cur.y, dx, dy, dt, hover: this.ui.hover },
      ...{ down: input.down("primary"), pressed: input.pressed("primary"), wheel: input.consumeWheel() },
      key: (a) => input.pressed(a),
    });
    if (got?.redraw) this.redrawIn = 0;
    if (got?.action) this.onAction(got.action);
    if (!got?.capture) {
      this.cur.x = THREE.MathUtils.clamp(this.cur.x + dx, 0, W);
      this.cur.y = THREE.MathUtils.clamp(this.cur.y + dy, 0, H);
    }
    const hover = this.ui.hit(this.cur.x, this.cur.y);
    if (hover !== this.ui.hover) {
      this.ui.hover = hover;
      this.redrawIn = 0;
      if (hover) this.audio.ui("hover");
    }
    if (!this.input.pressed("primary") || !hover) return;
    this.audio.ui("click");
    this.redrawIn = 0;
    const action = this.book.click(hover, c);
    if (action) this.onAction(action);
    else if (hover.startsWith("make:")) {
      this.audio.ui("error");
      this.say(craftRefusal(c), "#ff6a50");
    }
  }

  private redraw(c: HoloContext) {
    this.redrawIn = 0.1;
    this.ui.begin();
    if (this.message && this.time > this.message.until) this.message = null;
    drawChrome(c, this.message, this.book.page(this.sel).hint);
    this.book.page(this.sel).draw(c);
    if (this.guide && !this.book.current) highlight(this.ui, this.guide);
    this.preview.show(this.book.current ? (this.book.current.planner?.preview ?? null) : previewItem(this.sel, c));
    this.texture.needsUpdate = true;
  }

  private onKey(e: KeyboardEvent): boolean {
    if (!this.isOpen || !this.book.key(this.sel, e)) return false;
    this.redrawIn = 0;
    return true;
  }
}
