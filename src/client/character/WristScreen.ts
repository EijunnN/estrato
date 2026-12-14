import * as THREE from "three";
import { ITEMS, type ItemId } from "../../shared/data/items";
import { getLocale } from "../../shared/i18n/locale";
import { t } from "../../shared/i18n/t";
import type { Inventory } from "../../shared/net/protocol";
import { viewModelMaterial } from "../player/viewmodel/rig/viewModelMaterial";

const W = 256;
const H = 448;
const CYAN = "#37d8ff";

export interface WristState {
  x: number;
  z: number;
  yaw: number;
  inventory: Inventory;
}

/**
 * Live display of the wrist computer: compass, position and carried resources,
 * drawn into a canvas a few times per second and shown as an emissive texture
 * (it blooms like a real screen).
 */
export class WristScreen {
  readonly material: THREE.MeshStandardMaterial;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly texture: THREE.CanvasTexture;
  private timer = 1;
  private time = 0;

  constructor() {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas unavailable");
    this.ctx = ctx;
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.flipY = false; // glTF UVs
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.material = viewModelMaterial({
      color: "#000000",
      emissive: "#ffffff",
      emissiveMap: this.texture,
      emissiveIntensity: 1.5,
      roughness: 0.18,
      metalness: 0,
    });
  }

  update(dt: number, s: WristState) {
    this.time += dt;
    this.timer += dt;
    if (this.timer < 0.2) return;
    this.timer = 0;
    this.draw(s);
    this.texture.needsUpdate = true;
  }

  private draw(s: WristState) {
    const c = this.ctx;
    const bg = c.createRadialGradient(W / 2, 150, 10, W / 2, 150, 300);
    bg.addColorStop(0, "#08222b");
    bg.addColorStop(1, "#020709");
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);
    c.strokeStyle = "rgba(55,216,255,0.07)";
    c.lineWidth = 1;
    for (let y = 0; y < H; y += 16) line(c, 0, y, W, y);
    for (let x = 0; x < W; x += 16) line(c, x, 0, x, H);

    c.fillStyle = CYAN;
    c.font = "bold 20px ui-monospace, Consolas, monospace";
    c.textBaseline = "middle";
    c.fillText("R·I·G", 16, 26);
    const now = new Date();
    const clock = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    c.textAlign = "right";
    c.fillText(clock, W - 16, 26);
    c.textAlign = "left";
    c.fillStyle = "rgba(55,216,255,0.5)";
    c.fillRect(16, 44, W - 32, 2);

    this.compass(s);

    c.fillStyle = "rgba(160,230,255,0.85)";
    c.font = "16px ui-monospace, Consolas, monospace";
    c.textAlign = "center";
    c.fillText(`X ${Math.round(s.x)}   Z ${Math.round(s.z)}`, W / 2, 262);
    c.textAlign = "left";
    c.fillStyle = "rgba(55,216,255,0.5)";
    c.fillRect(16, 284, W - 32, 2);

    let y = 316;
    c.font = "bold 18px ui-monospace, Consolas, monospace";
    for (const id of Object.keys(ITEMS) as ItemId[]) {
      const def = ITEMS[id];
      c.fillStyle = def.color;
      c.fillRect(18, y - 9, 18, 18);
      c.fillStyle = "#d8f6ff";
      c.fillText((getLocale() === "es" ? def.name.split(" ").pop() : def.short)?.toUpperCase() ?? id, 46, y);
      c.textAlign = "right";
      c.fillText(String(s.inventory[id] ?? 0), W - 18, y);
      c.textAlign = "left";
      y += 34;
    }
    const blink = Math.sin(this.time * 3) > -0.3;
    c.fillStyle = blink ? "#5dff9a" : "rgba(93,255,154,0.25)";
    c.beginPath();
    c.arc(24, H - 26, 6, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "rgba(160,230,255,0.75)";
    c.font = "14px ui-monospace, Consolas, monospace";
    c.fillText(t("hudMore.wristOnline"), 40, H - 26);
  }

  private compass(s: WristState) {
    const c = this.ctx;
    const cx = W / 2;
    const cy = 150;
    const r = 78;
    const heading = ((((-s.yaw * 180) / Math.PI) % 360) + 360) % 360;
    c.strokeStyle = "rgba(55,216,255,0.55)";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.stroke();
    c.font = "bold 18px ui-monospace, Consolas, monospace";
    c.textAlign = "center";
    for (let d = 0; d < 360; d += 15) {
      const a = ((d - heading) * Math.PI) / 180 - Math.PI / 2;
      const major = d % 90 === 0;
      const r0 = r - (major ? 14 : 7);
      c.strokeStyle = major ? CYAN : "rgba(55,216,255,0.45)";
      line(c, cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      if (major) {
        c.fillStyle = d === 0 ? "#ff7b5a" : "#bfefff";
        c.fillText(
          ["N", "E", "S", t("hud.pointW")][d / 90] ?? "",
          cx + Math.cos(a) * (r - 28),
          cy + Math.sin(a) * (r - 28),
        );
      }
    }
    c.fillStyle = CYAN;
    c.beginPath();
    c.moveTo(cx, cy - r - 4);
    c.lineTo(cx - 8, cy - r - 16);
    c.lineTo(cx + 8, cy - r - 16);
    c.fill();
    c.font = "bold 30px ui-monospace, Consolas, monospace";
    c.fillStyle = "#e9fbff";
    c.fillText(`${Math.round(heading) % 360}°`, cx, cy);
    c.textAlign = "left";
  }
}

function line(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.stroke();
}
