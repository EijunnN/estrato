import * as THREE from "three";
import type { MachineState } from "../../shared/net/protocol";
import { drawOf, OVERCLOCKABLE, overclockTag } from "../../shared/overclock/overclock";
import { faceKey, type ScreenFace, type Tone } from "./machineStatus";

/** Canvas size: the display mesh is 1.4 m × 0.7 m (SCREEN_W / SCREEN_H in tools/blender/machines/smelter.py). */
const W = 256;
const H = 128;
const PAD = 10;
const FONT = "ui-monospace, Consolas, monospace";
const TONE: Record<Tone, string> = { ok: "#3fe486", warn: "#ffb02e", off: "#ff4a3a" };
const TEXT = "#eafcff";
const DIM = "#9fd2e0";
/** Displays farther than this from the camera (m) are not redrawn: nobody can read them, and big bases have many. */
export const SCREEN_RANGE = 55;

/** True if a machine's display is close enough to `eye` to be worth redrawing (always, without an eye). */
export const inScreenRange = (m: { x: number; z: number }, eye?: { x: number; z: number }) =>
  !eye || (m.x - eye.x) ** 2 + (m.z - eye.z) ** 2 <= SCREEN_RANGE ** 2;

/** An overclockable machine's corner of the status band: its draw now (kW) and its speed tag ("200 %") if it has cores. */
export interface ScreenClock {
  kw: number;
  tag: string | null;
}

/**
 * A machine's built-in status display (the `*_screen` mesh): a small canvas on
 * an unlit, un-tone-mapped material so it reads by day and by night. Drawn
 * only when what it says changes (ScreenFace key), never every frame. Build
 * holograms and wrist previews do not make one (MachineView `override`).
 */
export class MachineScreen {
  readonly material: THREE.MeshBasicMaterial;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly texture: THREE.CanvasTexture;
  private key = "";

  constructor(private readonly type: MachineState["type"]) {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas unavailable");
    this.ctx = ctx;
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.flipY = false; // glTF UVs
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.material = new THREE.MeshBasicMaterial({ map: this.texture, color: "#dddddd", toneMapped: false });
  }

  /** Show `face` (and an overclockable machine `m`'s kW and speed tag); redraws (and re-uploads the texture) only if it differs from what is on screen. */
  show(face: ScreenFace | null, m?: MachineState) {
    const clock = m && OVERCLOCKABLE.has(m.type) ? { kw: m.working ? drawOf(m) : 0, tag: overclockTag(m) } : undefined;
    const key = face ? `${faceKey(face)}|${clock ? `${Math.round(clock.kw)}${clock.tag}` : ""}` : "";
    if (!face || key === this.key) return false;
    this.key = key;
    if (this.type === "sign_panel") this.led(face);
    else this.draw(face, clock);
    this.texture.needsUpdate = true;
    return true;
  }

  dispose() {
    this.texture.dispose();
    this.material.dispose();
  }

  private draw(f: ScreenFace, clock?: ScreenClock) {
    const c = this.ctx;
    const tone = this.type === "nexus" && f.tone === "ok" ? "#76edff" : TONE[f.tone];
    c.fillStyle = this.type === "nexus" ? "#100b29" : "#03121a";
    c.fillRect(0, 0, W, H);
    c.fillStyle = "rgba(120,220,255,0.05)";
    for (let y = 32; y < H; y += 4) c.fillRect(0, y, W, 1);
    // Status band.
    c.fillStyle = this.type === "nexus" ? "#211941" : tone;
    c.fillRect(0, 0, W, 32);
    c.textBaseline = "middle";
    const corner = clock ? this.clock(clock) + 8 : 0;
    if (this.type === "nexus") {
      c.save();
      c.translate(21, 16);
      c.strokeStyle = "#b691ff";
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(0, -13);
      c.lineTo(9, 0);
      c.lineTo(0, 13);
      c.lineTo(-9, 0);
      c.closePath();
      c.moveTo(-9, 0);
      c.lineTo(9, 0);
      c.moveTo(0, -13);
      c.lineTo(3, 0);
      c.lineTo(0, 13);
      c.stroke();
      c.restore();
    }
    const start = this.type === "nexus" ? 39 : PAD;
    this.text(f.status, start, 17, 25, this.type === "nexus" ? tone : "#071016", W - start - PAD - corner);
    // Figures and bar.
    const side = f.side ? this.text(f.side, W - PAD, 59, 22, tone, 90, "right") : 0;
    this.text(f.big, PAD, 58, 38, TEXT, W - 2 * PAD - (side ? side + 8 : 0));
    c.fillStyle = "rgba(255,255,255,0.13)";
    c.fillRect(PAD, 80, W - 2 * PAD, 12);
    c.fillStyle = this.type === "nexus" ? "#aa74ff" : tone;
    c.fillRect(PAD, 80, (W - 2 * PAD) * Math.max(0, Math.min(1, f.bar)), 12);
    // Bottom: mini bars (two columns), a note, or storage's top items in two columns.
    if (f.bars?.length) {
      f.bars.forEach(([name, share], i) => {
        const x = i % 2 === 0 ? PAD : W / 2 + 4;
        const y = 102 + Math.floor(i / 2) * 16;
        const w = W / 2 - PAD - 4;
        this.text(name, x, y, 13, DIM, 52);
        c.fillStyle = "rgba(255,255,255,0.13)";
        c.fillRect(x + 56, y - 4, w - 56, 8);
        c.fillStyle = share < 0.02 ? TONE.warn : tone;
        c.fillRect(x + 56, y - 4, (w - 56) * Math.max(0, Math.min(1, share)), 8);
      });
      return;
    }
    if (!f.rows.length) {
      this.text(f.note, PAD, 111, 20, DIM, W - 2 * PAD);
      return;
    }
    f.rows.forEach(([name, n], i) => {
      const x = i % 2 === 0 ? PAD : W / 2 + 4;
      const y = 104 + Math.floor(i / 2) * 18;
      const w = W / 2 - PAD - 4;
      const num = this.text(n, x + w, y, 17, TEXT, 48, "right");
      this.text(name, x, y, 17, DIM, w - num - 6);
    });
  }

  /** A LED sign: its text in big dot-matrix letters (`big` over `note`), green, amber, or red on an alarm. */
  private led(f: ScreenFace) {
    const c = this.ctx;
    c.fillStyle = f.tone === "off" ? "#2a0404" : "#020b07";
    c.fillRect(0, 0, W, H);
    c.textBaseline = "middle";
    const color = f.tone === "off" ? "#ff4a36" : f.tone === "warn" ? "#ffb02e" : "#5dffa4";
    this.text(f.big, W / 2, f.note ? 44 : 64, f.note ? 44 : 56, color, W - 20, "center");
    if (f.note) this.text(f.note, W / 2, 96, 40, f.tone === "off" ? "#ffd0c8" : TEXT, W - 20, "center");
    c.fillStyle = "rgba(0,0,0,0.42)";
    for (let y = 0; y < H; y += 4) c.fillRect(0, y, W, 1);
    for (let x = 0; x < W; x += 4) c.fillRect(x, 0, 1, H);
    c.fillStyle = color;
    c.fillRect(0, 0, W, 3);
    c.fillRect(0, H - 3, W, 3);
  }

  /** The kW figure at the band's right end, and before it a violet-gold speed tag; returns the width used. */
  private clock(k: ScreenClock): number {
    const c = this.ctx;
    let x = W - PAD - this.text(`${Math.round(k.kw)}kW`, W - PAD, 17, 17, "#071016", 64, "right");
    if (!k.tag) return W - PAD - x;
    c.font = `bold 16px ${FONT}`;
    const w = c.measureText(k.tag).width + 10;
    x -= w + 6;
    const g = c.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, "#7a3cff");
    g.addColorStop(1, "#ffb43a");
    c.fillStyle = g;
    c.fillRect(x, 5, w, 23);
    this.text(k.tag, x + w / 2, 17, 16, "#fff8e6", w, "center");
    return W - PAD - x;
  }

  /** Bold text at most `max` px wide (shrinks to fit); returns the width drawn. */
  private text(
    s: string,
    x: number,
    y: number,
    size: number,
    color: string,
    max: number,
    align: CanvasTextAlign = "left",
  ) {
    const c = this.ctx;
    let px = size;
    do c.font = `bold ${px}px ${FONT}`;
    while (c.measureText(s).width > max && --px > 9);
    c.fillStyle = color;
    c.textAlign = align;
    c.fillText(s, x, y);
    return Math.min(max, c.measureText(s).width);
  }
}
