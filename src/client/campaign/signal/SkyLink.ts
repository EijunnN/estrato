import { type Camera, Vector3 } from "three";
import { t } from "../../../shared/i18n/t";
import type { OrbitalStation } from "../finale/OrbitalStation";

// A direction in the sky, independent of movement, FOV and the station's parallax.
export function bearing(camera: Camera, direction: Vector3, out: Vector3) {
  out.copy(direction).multiplyScalar(860).add(camera.position).applyMatrix4(camera.matrixWorldInverse);
  const behind = out.z >= 0;
  if (behind) out.z = -0.01;
  out.applyMatrix4(camera.projectionMatrix);
  const visible = !behind && Math.abs(out.x) < 0.8 && Math.abs(out.y) < 0.64;
  if (!visible) {
    const scale = Math.max(Math.abs(out.x) / 0.8, Math.abs(out.y) / 0.58, 1e-6);
    out.x /= scale;
    out.y /= scale;
    if (behind && Math.abs(out.x) + Math.abs(out.y) < 0.01) out.x = 0.8;
  }
  return visible;
}
export class SkyLink {
  private tag = document.createElement("div");
  private point = new Vector3();
  private left = 0;
  private pulse = false;
  constructor(private station: OrbitalStation) {
    this.tag.id = "sky-link";
    this.tag.hidden = true;
    document.getElementById("hud")!.append(this.tag);
  }
  start(pulse = false) {
    this.left = 10;
    this.pulse = pulse;
  }
  close() {
    this.tag.remove();
  }
  update(dt: number, camera: Camera, active: boolean) {
    this.tag.hidden = !active || this.left <= 0;
    if (this.tag.hidden) return;
    this.left -= dt;
    const p = this.point;
    const visible = bearing(camera, this.station.direction, p);
    if (this.pulse && (visible || this.left < 4)) {
      this.station.pulseDock(false);
      this.pulse = false;
    }
    const arrow = visible ? "◇" : Math.abs(p.x) > 0.65 ? (p.x > 0 ? "▶" : "◀") : p.y > 0 ? "▲" : "▼";
    const label = `${arrow} ${t("hud.dock")}`;
    if (this.tag.textContent !== label) this.tag.textContent = label;
    this.tag.style.left = `${50 + p.x * 50}%`;
    this.tag.style.top = `${50 - p.y * 50}%`;
  }
}
