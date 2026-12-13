import * as T from "three";
import type { StructureState } from "../../shared/data/structures";
import { fieldMode, fieldReach } from "../../shared/gravity/fields";
import { heldDecks } from "../../shared/gravity/levitation";
import type { MachineState } from "../../shared/net/protocol";
import { LIFT } from "./suit/flight";

/** What it reads each frame: the machines and floors of the room, where the player is, and what they are setting. */
export interface GravityFrame {
  player: { pos: { x: number; y: number; z: number } };
  menu: { isOpen: boolean; sel: { machine: number | null } };
  build: { active: boolean; item?: string | null; group: T.Group };
}
interface Source {
  footprints(): Iterable<MachineState>;
  floors: readonly StructureState[];
  placed: Map<number, { view: { group: T.Group } }>;
}

/** An upright sheet of light: bright at its foot, gone at its top, with bands that climb it. */
export const curtain = (color: T.Color, bands: number) =>
  new T.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uGain: { value: 1 }, uColor: { value: color }, uBands: { value: bands } },
    vertexShader: VERT,
    fragmentShader: `uniform float uTime, uGain, uBands; uniform vec3 uColor; varying vec2 vUv;
      void main(){
        float rise = fract(vUv.y * uBands - uTime * 0.35);
        float band = smoothstep(0.0, 0.08, rise) * smoothstep(0.5, 0.08, rise);
        float foot = pow(1.0 - vUv.y, 2.4);
        float weave = 0.75 + 0.25 * sin(vUv.x * 180.0 + uTime * 1.7);
        gl_FragColor = vec4(uColor * uGain * (foot * 0.9 + band * 0.35 * (1.0 - vUv.y)) * weave, 1.0);
      }`,
    ...{ transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide },
  });
const VERT = `varying vec2 vUv; void main(){ vUv = uv; vec4 p = vec4(position, 1.0);
#ifdef USE_INSTANCING
p = instanceMatrix * p;
#endif
gl_Position = projectionMatrix * modelViewMatrix * p; }`;
const tube = new T.CylinderGeometry(1, 1, 1, 72, 1, true).translate(0, 0.5, 0);
const glowDisc = new T.CircleGeometry(1, 40).rotateX(Math.PI / 2);
export const soft = (color: T.Color) =>
  new T.ShaderMaterial({
    uniforms: { uGain: { value: 1 }, uColor: { value: color } },
    vertexShader: VERT,
    fragmentShader: `uniform float uGain; uniform vec3 uColor; varying vec2 vUv;
      void main(){ float d = length(vUv - 0.5) * 2.0; float ring = smoothstep(0.2, 0.0, abs(d - 0.72));
        gl_FragColor = vec4(uColor * uGain * (pow(max(0.0, 1.0 - d), 1.6) + ring * 0.5), 1.0); }`,
    ...{ transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide },
  });
const VIOLET = new T.Color(0.75, 0.5, 1.9);
const CYAN = new T.Color(0.35, 1.05, 1.7);
const ALARM = new T.Color(1.9, 0.5, 0.2);
const MOTES = 180;

/**
 * Gravity made visible around the base: the boundary of every field generator (bright while a player places or
 * configures one, faint while it works), the 48 m column over a working lift, the beam between linked couplers, and
 * under every floating deck the glow of its emitters with motes of light sinking from it (amber and blinking when no
 * anchor holds it). One pooled mesh per thing in sight; nothing is built per frame.
 */
export class GravityWorld {
  readonly group = new T.Group();
  private readonly domes: T.Mesh<T.BufferGeometry, T.ShaderMaterial>[] = [];
  private readonly columns: T.Mesh<T.BufferGeometry, T.ShaderMaterial>[] = [];
  private readonly glows = [soft(VIOLET), soft(ALARM)].map((m) => new T.InstancedMesh(glowDisc, m, 256));
  private readonly beams = new T.LineSegments(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({
      color: CYAN.clone().multiplyScalar(2.2),
      transparent: true,
      blending: T.AdditiveBlending,
    }),
  );
  private readonly motes = new T.Points(
    new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(new Float32Array(MOTES * 3), 3)),
    new T.PointsMaterial({
      color: VIOLET,
      size: 0.16,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  private readonly fall = Array.from({ length: MOTES }, () => ({ deck: -1, t: Math.random(), dx: 0, dz: 0 }));
  private held = new Set<number>();
  private wait = 0;
  private time = 0;

  constructor(
    private readonly src: Source,
    private readonly ground: (x: number, z: number) => number,
  ) {
    for (const g of this.glows) g.frustumCulled = false;
    this.beams.frustumCulled = this.motes.frustumCulled = false;
    this.group.add(...this.glows, this.beams, this.motes);
  }

  private pooled(pool: T.Mesh<T.BufferGeometry, T.ShaderMaterial>[], i: number, color: T.Color, bands: number) {
    let mesh = pool[i];
    if (!mesh) {
      mesh = new T.Mesh(tube, curtain(color, bands));
      mesh.renderOrder = 3;
      pool.push(mesh);
      this.group.add(mesh);
    }
    mesh.visible = true;
    mesh.material.uniforms.uTime!.value = this.time;
    return mesh;
  }

  update(dt: number, s: GravityFrame) {
    this.time += dt;
    this.wait -= dt;
    const machines = [...this.src.footprints()];
    const decks = this.src.floors.filter((f) => f.type === "grav_foundation");
    if (this.wait <= 0) {
      this.wait = 0.5;
      this.held = heldDecks(decks, machines);
    }
    const base = (m: MachineState) => m.y ?? this.ground(m.x, m.z);
    let d = 0;
    let c = 0;
    const lines: number[] = [];
    const picked = s.menu.isOpen ? s.menu.sel.machine : null;
    for (const m of machines) {
      if (m.type === "gravity_field") {
        const setting = picked === m.id;
        const gain = setting ? 1.5 : m.working ? 0.42 : 0;
        if (gain <= 0) continue;
        const dome = this.pooled(this.domes, d++, VIOLET, 3);
        const r = fieldReach(m);
        dome.position.set(m.x, base(m) - 1, m.z);
        dome.scale.set(r, 7 + 6 * (1 - fieldMode(m).gravity), r);
        dome.material.uniforms.uGain!.value = gain;
      } else if (m.type === "grav_lift" && m.working) {
        const col = this.pooled(this.columns, c++, CYAN, 14);
        col.position.set(m.x, base(m) + 0.25, m.z);
        col.scale.set(LIFT.RADIUS, LIFT.HEIGHT, LIFT.RADIUS);
        col.material.uniforms.uGain!.value = 0.5;
      } else if (m.type === "grav_coupler" && m.partner != null && m.droneMode !== "receive") {
        const to = machines.find((o) => o.id === m.partner);
        if (to) lines.push(m.x, base(m) + 4.2, m.z, to.x, base(to) + 4.2, to.z);
      }
    }
    // The hologram of a field generator being placed carries its default radius.
    const holo = s.build.active ? s.build.group.children.find((o) => o.userData.field) : undefined;
    if (holo?.visible) {
      const dome = this.pooled(this.domes, d++, VIOLET, 3);
      dome.position.copy(holo.position).setY(holo.position.y - 1);
      dome.scale.set(fieldReach({ type: "gravity_field" }), 9, fieldReach({ type: "gravity_field" }));
      dome.material.uniforms.uGain!.value = 1.2;
    }
    for (let i = d; i < this.domes.length; i++) this.domes[i]!.visible = false;
    for (let i = c; i < this.columns.length; i++) this.columns[i]!.visible = false;
    this.beams.geometry.setAttribute("position", new T.Float32BufferAttribute(lines, 3));
    this.beams.visible = lines.length > 0 && Math.sin(this.time * 23) > -0.6;
    this.underglow(decks, s.player.pos, dt);
  }

  /** The emitters under the decks in sight, and the motes sinking from the ones that are held. */
  private underglow(decks: StructureState[], eye: { x: number; z: number }, dt: number) {
    const near = decks.filter((f) => Math.hypot(f.x - eye.x, f.z - eye.z) < 220);
    const counts = [0, 0];
    const m4 = new T.Matrix4();
    for (const f of near) {
      const k = this.held.has(f.id) ? 0 : 1;
      if (counts[k]! >= 256) continue;
      m4.makeScale(3.7, 1, 3.7).setPosition(f.x, f.y - 1.06, f.z);
      this.glows[k]!.setMatrixAt(counts[k]!++, m4);
    }
    this.glows.forEach((g, k) => {
      g.count = counts[k]!;
      g.instanceMatrix.needsUpdate = true;
      const blink = k ? 0.35 + 0.65 * Math.max(0, Math.sin(this.time * 4)) : 0.8 + 0.2 * Math.sin(this.time * 1.3);
      (g.material as T.ShaderMaterial).uniforms.uGain!.value = blink * (k ? 0.7 : 0.6);
    });
    const live = near.filter((f) => this.held.has(f.id));
    const pos = this.motes.geometry.getAttribute("position") as T.BufferAttribute;
    this.motes.visible = live.length > 0;
    this.fall.forEach((p, i) => {
      p.t += dt * 0.22;
      let deck = live.find((f) => f.id === p.deck);
      if (p.t >= 1 || !deck) {
        deck = live[Math.floor(Math.random() * live.length)];
        Object.assign(p, {
          deck: deck?.id ?? -1,
          t: deck ? p.t % 1 : 0,
          dx: (Math.random() - 0.5) * 7,
          dz: (Math.random() - 0.5) * 7,
        });
      }
      if (deck) pos.setXYZ(i, deck.x + p.dx, deck.y - 1.1 - p.t * 7, deck.z + p.dz);
      else pos.setXYZ(i, 0, -9999, 0);
    });
    pos.needsUpdate = true;
  }
}
