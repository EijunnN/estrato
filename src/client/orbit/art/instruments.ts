import * as T from "three";
import { t } from "../../../shared/i18n/t";
import type { State } from "../../../shared/orbit/model";
import { black, gold, Hull, ice, ochre, steel, white } from "../../campaign/finale/model";
export class Screen {
  private ctx = document.createElement("canvas").getContext("2d")!;
  private tex = new T.CanvasTexture(this.ctx.canvas);
  readonly mesh = new T.Mesh(
    new T.PlaneGeometry(2.6, 0.82),
    new T.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false }),
  );
  private last = "";
  constructor() {
    this.ctx.canvas.width = 640;
    this.ctx.canvas.height = 200;
    this.tex.colorSpace = T.SRGBColorSpace;
  }
  paint(label: string, reading: string, percent: number) {
    const key = label + reading + Math.floor(percent * 100);
    if (this.last === key) return;
    this.last = key;
    const c = this.ctx;
    c.clearRect(0, 0, 640, 200);
    c.fillStyle = "#061e30de";
    c.fillRect(0, 0, 640, 200);
    c.fillStyle = "#88edfa";
    c.font = "bold 30px monospace";
    c.fillText(label, 22, 46);
    c.font = "bold 55px monospace";
    c.fillStyle = "#fff";
    c.fillText(reading, 20, 121, 590);
    for (let j = 0; j < 35; j++) {
      c.fillStyle = j >= 35 * percent ? "#20415b" : j % 5 ? "#60f6ff" : "#ffb165";
      c.fillRect(24 + 17 * j, 148, 14, 25);
    }
    this.tex.needsUpdate = true;
  }
}
export function telemetry(s: State, panels: Screen[]) {
  panels[0]!.paint(t("orbitUi.scrNet"), s.power ? "600 kW  ONLINE" : t("orbitUi.scrNoLink"), s.fuel / 100);
  const n = Object.values(s.stock).reduce((a, b) => a + b, 0);
  panels[1]!.paint(t("orbitUi.scrCargo"), t("orbitUi.scrUnits", { n }), Math.min(1, n / 300));
  panels[2]!.paint(t("orbitUi.scrThermal", { kw: s.kw }), `${Math.round(s.heat)} °C`, s.heat / 100);
  panels[3]!.paint(t("orbitUi.scrPressure"), "O₂   100%", 1);
}
export function miningDrone() {
  const h = new Hull();
  h.box(steel, 0, 0, 0, 1.6, 0.54, 1.1);
  h.box(ochre, 0, 0, 0, 1, 0.73, 1.3);
  h.box(black, 0, -0.44, 0, 0.8, 0.38, 0.8);
  for (const s of [-1, 1]) {
    h.box(white, 1.05 * s, 0, 0, 0.64, 0.52, 1.6);
    h.box(ice, 1.05 * s, -0.25, 0, 0.49, 0.19, 1.48);
    h.box(gold, 0, 0, s * 0.68, 0.6, 0.19, 0.1);
  }
  return h.mesh();
}
export function doorTrim(s: number) {
  const h = new Hull();
  for (const a of [-1, 1]) {
    h.box(black, 0, 0, a * 0.12, 1.87, 3.48, 0.065);
    h.box(steel, 0, 0, a * 0.16, 1.62, 3.27, 0.065);
    h.box(white, 0, 0.6, a * 0.19, 1.48, 1.82, 0.04);
    h.box(black, 0, 0.6, a * 0.22, 1.26, 0.79, 0.04);
    h.box(ice, 0, 0.22, a * 0.26, 1.17, 0.05, 0.04);
    h.box(ochre, 0, -1, a * 0.24, 1.54, 0.44, 0.08);
    for (let j = -2; j <= 2; j++) h.box(black, j * 0.28, -1, a * 0.29, 0.115, 0.48, 0.04, -s * 0.49);
  }
  return h.mesh();
}
