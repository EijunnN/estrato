import * as T from "three";
import { ITEMS } from "../../shared/data/items";
import { modules } from "../../shared/orbit/catalog";
import type { Pilot, Point, View } from "../../shared/orbit/model";
import { distance } from "../../shared/orbit/model";
import type { Input } from "../core/Input";
import { SLOTS } from "../core/keymap";
import type { Session } from "../session/Session";
import { Layout } from "./art/preview";
import type { Space } from "./art/space";
import type { Order, Terminal } from "./terminal";
export class Controls {
  menu = false;
  build = 0;
  locked = false;
  point: Point = { x: 0, y: 0, z: 0 };
  rot = 0;
  light = false;
  scan = false;
  yaw = 0;
  pitch = 0;
  velocity = new T.Vector3();
  private sendIn = 0;
  private ghost = new Layout();
  constructor(
    readonly s: Session,
    readonly input: Input,
    readonly panel: Terminal,
  ) {}
  send(order: Order) {
    this.s.net.send({ t: "orbit", ...order });
  }
  terminal(v: View, p: Pilot) {
    const i = this.input,
      t = this.panel;
    const dir = Number(i.pressed("nudgeRight")) - Number(i.pressed("nudgeLeft"));
    t.page = (t.page + dir + 5) % 5;
    t.turn(Math.sign(i.consumeWheel()) + Number(i.pressed("nudgeBack")) - Number(i.pressed("nudgeFwd")));
    if (i.pressed("rotate")) {
      if (t.page === 2) t.store++;
      else t.target = (t.target + 1) % 15;
    }
    if (i.pressed("secondary")) this.menu = false;
    const html = t.draw(this.s, v, p);
    const n = SLOTS.findIndex((a) => i.pressed(a));
    if (n >= 0) {
      if (t.page === 3 && n < 2 && p.zone !== "ground" && p.zone !== "seat") {
        this.build = n + 1;
        this.menu = false;
        this.locked = false;
      } else if (t.commands[n]) {
        this.send(t.commands[n]);
        if (["launch", "board", "leave"].includes(t.commands[n].op)) this.menu = false;
      }
    }
    i.consumeLook();
    return html;
  }
  walk(space: Space, p: Pilot, v: View, dt: number) {
    const i = this.input,
      t = this.panel,
      cam = space.camera;
    const [mx, my] = i.consumeLook();
    if (!this.menu && i.locked) {
      this.yaw -= mx;
      this.pitch = T.MathUtils.clamp(this.pitch - my, -1.52, 1.52);
    }
    cam.rotation.set(this.pitch, this.yaw, 0, "YXZ");
    const pos = new T.Vector3(p.x, p.y + 1.64, p.z);
    cam.position.lerp(pos, cam.position.distanceTo(pos) > 5 ? 1 : 1 - Math.exp(-dt * 19));
    const f = cam.getWorldDirection(new T.Vector3());
    const active = !this.menu && i.locked;
    i.nudging = this.build > 0;
    const thrust = new T.Vector3(
      Number(i.down("right")) - Number(i.down("left")),
      0,
      Number(i.down("back")) - Number(i.down("forward")),
    );
    thrust.applyEuler(new T.Euler(p.zone === "eva" ? this.pitch : 0, this.yaw, 0, "YXZ"));
    thrust.y += Number(i.down("jump")) - Number(i.down("crouch"));
    this.velocity.lerp(
      active ? thrust.clampLength(0, 1) : new T.Vector3(),
      1 - Math.exp(-dt * (p.zone === "eva" && !i.down("sprint") ? 3 : 22)),
    );
    this.sendIn -= dt;
    if (this.sendIn <= 0) {
      this.sendIn = 0.067;
      this.send({ op: "move", point: this.velocity });
    }
    this.ghost.visible = !!this.build && active;
    if (!active) return "";
    if (i.pressed("light")) this.light = !this.light;
    if (this.build) {
      if (!this.ghost.parent) space.scene.add(this.ghost);
      if (i.pressed("holster")) this.locked = !this.locked;
      if (!this.locked)
        this.point = { x: Math.round((p.x + f.x * 10) / 6) * 6, z: Math.round((p.z + f.z * 10) / 6) * 6, y: 0 };
      if (i.pressed("rotate")) this.rot = (this.rot + 1) % 4;
      const q = this.point;
      q.x += 6 * (Number(i.pressed("nudgeRight")) - Number(i.pressed("nudgeLeft")));
      q.z += 6 * (Number(i.pressed("nudgeBack")) - Number(i.pressed("nudgeFwd")));
      this.ghost.show(v.state, p, q, this.rot, t.kind, this.build === 2);
      const op = i.pressed("blueprints")
        ? "copy"
        : i.pressed("dismantle")
          ? "remove"
          : i.pressed("primary")
            ? this.build === 2
              ? "paste"
              : "build"
            : null;
      if (op) this.send({ op, point: q, kind: t.kind, index: t.target, rot: this.rot });
      if (i.pressed("secondary")) this.build = 0;
      return (
        (this.build === 2 ? "PLANO" : modules[t.kind]) +
        " · " +
        this.rot * 90 +
        "°　 H " +
        (this.locked ? "soltar" : "bloquear") +
        " · Flechas · R girar · B copiar 3×3 · X quitar · Clic colocar"
      );
    }
    if (p.zone === "station" && Math.abs(Math.abs(p.x) - 10) < 3 && Math.abs(Math.abs(p.z) - 10) < 3) {
      if (i.pressed("interact")) {
        t.page = p.x < 0 ? (p.z < 0 ? 2 : 1) : p.z < 0 ? 3 : 4;
        this.menu = true;
      }
      return "E · Acceder a consola　 O · Control orbital";
    }
    if (i.pressed("holster")) this.send({ op: "rescue" });
    const nearby = space.belt.find((r) => distance(p, r) < r.radius + 5);
    if (p.zone === "eva" && i.pressed("interact")) this.send({ op: "mine" });
    if (nearby && i.pressed("rotate")) this.send({ op: "rig" });
    if (i.pressed("inspect")) this.send({ op: "boots" });
    if (i.pressed("scan")) this.scan = !this.scan;
    if (nearby)
      return `${ITEMS[nearby.ore].name} · E extraer · R ${v.state.pieces.some((b) => b.remote && b.target === nearby.id) ? "retirar" : "instalar"} plataforma minera · H rescate`;
    const r = space.belt[t.target]!,
      d = distance(r, p);
    const target = this.scan ? r : { x: 0, y: 0, z: 0 };
    const aim = new T.Vector3(target.x - p.x, target.y - p.y, target.z - p.z)
      .normalize()
      .applyQuaternion(cam.quaternion.clone().invert());
    const guide =
      (this.scan ? `${ITEMS[r.ore].short} ${Math.round(d - r.radius)}` : `Base ${Math.round(distance(p, target))}`) +
      " m " +
      (aim.z > 0 ? "↶" : Math.abs(aim.x) > 0.12 ? (aim.x > 0 ? "→" : "←") : "◆") +
      (Math.abs(aim.y) > 0.12 ? (aim.y > 0 ? " ↑" : " ↓") : "");
    return p.zone === "eva" || this.scan
      ? `${guide}　 E extraer · F botas ${p.boots ? "ON" : "OFF"} · Shift frenar · H rescate`
      : "O terminal · M mapa · V escáner · Sal por una esclusa para iniciar EVA";
  }
}
