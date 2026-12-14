import * as T from "three";
import { ITEMS, type ItemId } from "../../shared/data/items";
import { bearing, blocked, PART_IDS, PARTS, type Part, sectorAt } from "../../shared/horizon/corona";
import {
  BLOCKS,
  type BlockKind,
  GRID,
  held,
  inCore,
  LEG,
  legStage,
  onDeck,
  SITE,
  sites,
} from "../../shared/horizon/deep";
import type { HorizonCommand, HState } from "../../shared/horizon/model";
import { reading, STORM, stormAt } from "../../shared/horizon/sim";
import type { Member } from "../../shared/orbit/model";
import type { Input } from "../core/Input";
import { ghostPart, nextSpots, spot } from "./scene/crown";
import { DeepScene, shipAt } from "./scene/DeepScene";
import { additive, part } from "./scene/models";

type Order = Omit<HorizonCommand, "t">;
export interface Far {
  h: HState;
  seed: number;
  /** Project clock now, and seconds since the state was heard. */
  t: number;
  since: number;
  me: Member;
  crew: Member[];
}
const KINDS = Object.keys(BLOCKS) as BlockKind[];
const key = (k: string, text: string) => `<b>${k}</b> ${text}`;

/** Riding Umbra and working in the deep region: the cameras, the suit's controls, what is being built, the HUD. */
export class Deep {
  scene?: DeepScene;
  exterior = false;
  private yaw = 0;
  private pitch = 0;
  private readonly pos = new T.Vector3();
  private sendIn = 0;
  private pick = 0;
  private turn = 0;
  private light = false;
  private was = "";
  private readonly ghosts: T.Mesh[] = [];
  private readonly tint = additive(0.3, 1, 0.75, 0.4);
  constructor(
    private readonly send: (o: Order) => void,
    private readonly input: Input,
    private readonly low: boolean,
  ) {}
  frame(f: Far, dt: number, gl: T.WebGLRenderer, show: number, free: boolean) {
    this.scene ??= new DeepScene(this.low);
    const { h, me } = f;
    const [sc, i] = [this.scene, this.input];
    const cam = sc.camera;
    const [mx, my] = i.consumeLook();
    this.yaw -= mx;
    this.pitch = T.MathUtils.clamp(this.pitch - my, -1.5, 1.5);
    if (this.was !== me.zone) {
      this.was = me.zone;
      this.pos.set(me.x, me.y, me.z);
      this.yaw = 0;
      this.pitch = 0;
      this.pick = 0;
    }
    const k = DeepScene.progress(h, f.since);
    let header = "";
    let footer = "";
    for (const g of this.ghosts) g.visible = false;
    sc.base.ghost(null);
    if (me.zone === "umbra") {
      const u = h.umbra;
      const ship = shipAt(k);
      if (i.pressed("crouch")) this.exterior = !this.exterior;
      if (this.exterior) {
        const d = new T.Vector3(Math.sin(this.yaw + 0.6), 0.32 + this.pitch * 0.6, Math.cos(this.yaw + 0.6));
        cam.position.copy(ship).addScaledVector(d.normalize(), 52);
        cam.lookAt(ship);
      } else {
        const head = sc.ship.root.rotation.y;
        cam.position.copy(ship).add(new T.Vector3(me.seat ? 0.85 : -0.85, 2.85, -13.1).applyAxisAngle(cam.up, head));
        cam.rotation.set(T.MathUtils.clamp(this.pitch, -1, 1), head + T.MathUtils.clamp(this.yaw, -1.9, 1.9), 0, "YXZ");
      }
      const view = key("C", this.exterior ? "Cabina" : "Vista exterior");
      if (u?.left) {
        const done = 1 - Math.max(0, u.left - f.since) / (u.total || 1);
        const shake = this.exterior ? 0 : 0.012 * (legStage(done) % 2);
        cam.position.x += (Math.random() - 0.5) * shake;
        cam.position.y += (Math.random() - 0.5) * shake;
        header = `ESTRATO UMBRA　/　${u.tow ? "REMOLQUE ASISTIDO" : LEG[legStage(done)]!.toUpperCase()}　　LLEGADA ${Math.ceil(Math.max(0, u.left - f.since))} s　　${u.at === "yard" ? "RUMBO A LA BASE PROFUNDA" : "RUMBO A LA ESTACIÓN"}`;
        footer = view;
      } else {
        if (i.pressed("interact")) this.send({ op: "depart" });
        if (i.pressed("dismantle")) this.send({ op: "leave" });
        header = `ESTRATO UMBRA　/　ATRACADA EN ${u?.at === "deep" ? "LA BASE PROFUNDA" : "EL ASTILLERO"}　　⛽ ${u?.fuel ?? 0}　❄ ${u?.coolant ?? 0}`;
        footer = `${key("E", "Zarpar")}　${key("X", "Desembarcar")}　${view}　${key("J", "Preparar expedición")}`;
      }
    } else {
      const to = new T.Vector3(me.x, me.y, me.z);
      if (this.pos.distanceTo(to) > 40) this.pos.copy(to);
      this.pos.lerp(to, 1 - Math.exp(-dt * 12));
      cam.position.set(this.pos.x, this.pos.y + 1.7, this.pos.z);
      cam.rotation.set(this.pitch, this.yaw, 0, "YXZ");
      const floor = onDeck(me.x, me.z, h.base) && Math.abs(me.y) < 0.05;
      const fwd = new T.Vector3(0, 0, -1).applyEuler(new T.Euler(floor ? 0 : this.pitch, this.yaw, 0, "YXZ"));
      const right = new T.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const v = fwd
        .multiplyScalar(Number(i.down("forward")) - Number(i.down("back")))
        .addScaledVector(right, Number(i.down("right")) - Number(i.down("left")));
      v.y += Number(i.down("jump")) - Number(i.down("crouch"));
      if (v.length() > 1) v.normalize();
      this.sendIn -= dt;
      if (v.lengthSq() > 0 && this.sendIn <= 0) {
        this.sendIn = 0.08;
        this.send({ op: "move", point: { x: v.x, y: v.y, z: v.z } });
      }
      if (i.pressed("blueprints")) this.send({ op: "boots" });
      if (i.pressed("light")) this.light = !this.light;
      const near = sectorAt(me);
      const list: (BlockKind | Part)[] = near >= 0 ? PART_IDS : KINDS;
      if (i.pressed("menu")) this.pick = (this.pick + 1) % (list.length + 1);
      if (i.pressed("rotate")) this.turn = (this.turn + 1) % 12;
      const chosen = list[Math.min(this.pick, list.length) - 1];
      const site = sites(f.seed).findIndex((s) => Math.hypot(s.x - me.x, s.y - me.y, s.z - me.z) < SITE.R);
      const here = !!h.umbra && h.umbra.at === "deep" && !h.umbra.left && inCore(me.x, me.z);
      if (i.pressed("interact") && (site >= 0 || here)) this.send({ op: site >= 0 ? "scan" : "board" });
      const weak = f.crew.find((q) => q.id !== me.id && q.zone === "deep" && Math.min(q.oxygen, q.energy) < 40);
      if (weak && i.pressed("mark")) this.send({ op: "rescue", index: weak.id });
      let build = `${key("Q", "Construir")}`;
      if (chosen && near >= 0) {
        const p = chosen as Part;
        const s = h.grid.sectors[near]!;
        const why = blocked(s, p);
        const steps = (((this.turn - bearing(near)) % 12) + 12) % 12;
        this.tint.color.setRGB(why ? 1.2 : steps ? 1.2 : 0.3, why ? 0.2 : steps ? 0.8 : 1, why ? 0.15 : 0.3);
        nextSpots(s, p).forEach((where, n) => {
          let g = this.ghosts[n];
          if (!g) {
            g = new T.Mesh(undefined, this.tint);
            g.matrixAutoUpdate = false;
            this.ghosts.push(g);
            sc.scene.add(g);
          }
          g.geometry = part(ghostPart(p), this.tint, true).geometry;
          spot(g.matrix, near, where, steps);
          g.visible = true;
        });
        if (i.pressed("primary")) this.send({ op: "part", index: near, kind: p, y: this.turn });
        if (i.pressed("secondary")) this.send({ op: "strip", index: near, kind: p });
        build = `<b>${PARTS[p].name}</b> ${s[p]}/${PARTS[p].max}　${why ?? (steps ? "Gira con R hasta alinear" : "Alineada")}　${key("Clic", "Montar")}　${key("Clic der.", "Desmontar")}　${key("R", "Girar")}　${key("Q", "Siguiente")}`;
      } else if (chosen) {
        const kind = chosen as BlockKind;
        const flat = new T.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
        const x = Math.round((me.x + flat.x * 9) / GRID) * GRID;
        const z = Math.round((me.z + flat.z * 9) / GRID) * GRID;
        const taken = inCore(x, z) || h.base.some((b) => b.x === x && b.z === z);
        sc.base.ghost({ x, z }, !taken);
        if (i.pressed("primary")) this.send({ op: "block", kind, x, y: z });
        if (i.pressed("secondary")) this.send({ op: "unblock", x, y: z });
        const bill = Object.entries(BLOCKS[kind].cost).map(([id, n]) => `${n} ${ITEMS[id as ItemId].short}`);
        build = `<b>${BLOCKS[kind].name}</b>　${free ? "" : bill.join(" · ")}　${key("Clic", "Colocar")}　${key("Clic der.", "Retirar")}　${key("Q", "Siguiente")}`;
      }
      const r = reading(f.seed, f.t);
      const storm = stormAt(f.seed, f.t);
      const safe = floor || held(me.x, me.y, me.z, h.base) || near >= 0;
      const pull = safe
        ? "ZONA ANCLADA"
        : `<i>DERIVA ${((1 + 3 * r.distortion) * (r.activity > STORM ? 2 : 1)).toFixed(1)} m/s</i>`;
      const alert = storm.on
        ? `<i>PERTURBACIÓN · ${storm.left} s</i>`
        : storm.wait < 60
          ? `Perturbación en ${storm.wait} s`
          : "";
      const far = Math.hypot(me.x, me.y, me.z);
      header = `${near >= 0 ? `CORONA · SECTOR ${near + 1}` : "BASE PROFUNDA"}　　O₂ ${Math.ceil(me.oxygen)}%　⚡ ${Math.ceil(me.energy)}%　　${floor ? (me.boots ? "BOTAS" : "CUBIERTA") : "VUELO"}　·　${pull}${far > 60 ? `　·　BASE A ${Math.round(far)} m` : ""}${alert ? `　·　${alert}` : ""}`;
      footer = [
        site >= 0
          ? key("E", h.clock >= (h.sites[site] ?? 0) ? "Medir el punto de investigación" : "Punto en reposo")
          : here
            ? key("E", "Embarcar en Umbra")
            : "",
        weak ? key("T", `Rescatar a ${weak.name}`) : "",
        build,
        `${key("B", me.boots ? "Soltar botas" : "Botas")}　${key("Espacio / C", "Subir / bajar")}　${key("J", "Consola")}`,
      ]
        .filter(Boolean)
        .join("　　");
    }
    sc.show = show;
    sc.update(h, f.seed, f.crew, me.id, f.t, dt, k, this.light);
    sc.render(gl);
    return { header, footer };
  }
}
