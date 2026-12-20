import { type Camera, Vector3 } from "three";
import { ITEMS } from "../../shared/data/items";
import { MACHINES } from "../../shared/data/machines";
import { getLocale } from "../../shared/i18n/locale";
import { t } from "../../shared/i18n/t";
import { portEnd } from "../../shared/rules/belts";
import { translateDom } from "../i18n/dom";
import type { WorldScene } from "../world/WorldScene";
import type { Hint, Target } from "./guide";
import { lines } from "./lines";

export class AuraView {
  private card = document.createElement("aside");
  private pin = document.createElement("div");
  private point = new Vector3();
  private marker?: { x: number; y: number; z: number; name: string };
  private last = "";
  constructor() {
    this.card.id = "aura";
    this.pin.id = "aura-pin";
    this.pin.hidden = this.card.hidden = true;
    this.card.innerHTML = `<header><b>◈ A U R A</b><i>▂▅▇▃▆▂</i><span></span></header><p></p><strong></strong><footer data-t="aura.keys"></footer><meter min="0" max="12"></meter>`;
    this.card.setAttribute("aria-live", "polite");
    translateDom(this.card);
    document.getElementById("hud")!.append(this.pin, this.card);
  }
  show(h: Hint | undefined, menu: boolean, speaking: boolean) {
    this.card.hidden = !h;
    if (!h || menu || !this.marker) this.pin.hidden = true;
    document.body.classList.toggle("aura-training", !!h?.step && !menu);
    if (!h) return;
    this.card.classList.toggle("talk", speaking);
    this.card.classList.toggle("compact", menu);
    const key = h.line + h.headline + h.action + h.step + getLocale();
    if (key === this.last) return;
    this.last = key;
    this.card.querySelector("span")!.textContent = h.step ? t("aura.training", { step: h.step }) : t("aura.link");
    this.card.querySelector("p")!.textContent = h.headline ?? lines[h.line];
    this.card.querySelector("strong")!.textContent = h.action;
    const bar = this.card.querySelector("meter")!;
    bar.value = h.step ?? 0;
    bar.hidden = !h.step;
  }
  locate(scene: WorldScene, p: Vector3, target?: Target, taken?: Set<number | null>) {
    this.marker = undefined;
    if (!target) return;
    if (typeof target === "object") {
      const { machine: m, port } = target;
      const def = MACHINES[m.type];
      const end =
        port &&
        portEnd(
          m,
          def.ports.findIndex((o) => o.kind === port),
          scene.world,
        );
      const pos = end || { x: m.x, y: (m.y ?? scene.world.height(m.x, m.z)) + def.height, z: m.z };
      this.marker = { ...pos, name: port ? (port === "in" ? t("hud.inputPort") : t("hud.outputPort")) : def.name };
      return;
    }
    const ore = target !== "branches";
    const type = target === "copper" ? "copper" : "ferrite";
    const list = ore
      ? scene.world
          .depositsNear(p.x, p.z, 320)
          .filter((n) => n.type === type && !taken?.has(n.id) && (scene.nodes.amounts.get(n.id) ?? 1) >= 1)
      : scene.vegetation.nearbyBranches;
    let best = Infinity;
    for (const n of list) {
      const dist = p.distanceToSquared(n);
      if (dist >= best) continue;
      best = dist;
      this.marker = {
        x: n.x,
        z: n.z,
        y: n.y + (ore ? 1.2 : 0.15),
        name: ITEMS[ore ? (type === "copper" ? "copper_ore" : "ferrite_ore") : "branches"].short.toUpperCase(),
      };
    }
  }
  project(camera: Camera) {
    const m = this.marker;
    if (!m || this.card.hidden || this.card.classList.contains("compact")) return;
    const p = this.point.copy(m);
    const dist = Math.ceil(p.distanceTo(camera.position));
    p.applyMatrix4(camera.matrixWorldInverse);
    const behind = p.z >= 0;
    if (behind) p.z = -0.01;
    p.applyMatrix4(camera.projectionMatrix);
    const side = behind || Math.abs(p.x) > 0.84;
    const x = side ? (p.x < 0 ? 8 : 92) : 50 + p.x * 50;
    const y = side ? 44 : Math.min(78, Math.max(18, 50 - p.y * 50));
    const text = `${(side ? (x < 50 ? "◀ " : "▶ ") : "◇ ") + m.name} · ${dist} m`;
    if (this.pin.textContent !== text) this.pin.textContent = text;
    this.pin.style.left = `${x}%`;
    this.pin.style.top = `${y}%`;
    this.pin.hidden = false;
  }
}
