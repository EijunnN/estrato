import * as T from "three";
import { MACHINES } from "../../../shared/data/machines";
import { heightOf } from "../../../shared/data/ports";
import { signal } from "../../../shared/operator/diagnostics";
import type { Session } from "../../session/Session";
import { colors, icons } from "../inspect";

const symbols = { ...icons, power: "ϟ", logic: "◇" };
const palette = { ...colors, power: "#ffe690", logic: "#d697ff" };
type Key = keyof typeof symbols;
const keys = Object.keys(symbols) as Key[];
const size = 64;
function atlas() {
  const image = document.createElement("canvas");
  image.width = size * keys.length;
  image.height = size;
  const g = image.getContext("2d")!;
  g.font = "bold 36px Arial";
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (const key of keys) {
    g.beginPath();
    g.arc(32, 32, 28, 0, Math.PI * 2);
    g.fillStyle = "#04131f";
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = palette[key];
    g.stroke();
    g.fillStyle = palette[key];
    g.fillText(symbols[key], 32, 34);
    g.translate(size, 0);
  }
  const texture = new T.CanvasTexture(image);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}
// A single depth-tested batch, with a bounded screen footprint at any distance.
class Beacons {
  private pos = new T.BufferAttribute(new Float32Array(256 * 3), 3);
  private ids = new T.BufferAttribute(new Float32Array(256), 1);
  private geometry = new T.BufferGeometry();
  private next = 0;
  private mode = "";
  private point = new T.Vector3();
  constructor(s: Session) {
    const mat = new T.ShaderMaterial({
      uniforms: { atlas: { value: atlas() } },
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      vertexShader: `attribute float symbol;
 varying float cell;
 void main(){
 vec4 eye=modelViewMatrix*vec4(position,1.);
 gl_Position=projectionMatrix*eye;
 gl_PointSize=clamp(490./max(1.,-eye.z),13.,34.);
 cell=symbol;
 }`,
      fragmentShader: `uniform sampler2D atlas;
 varying float cell;
 void main(){
 gl_FragColor=texture2D(atlas,vec2((cell+gl_PointCoord.x)/${keys.length}.0,1.-gl_PointCoord.y));
 if(gl_FragColor.a<.1)discard;
 #include <colorspace_fragment>
 }`,
    });
    this.geometry.setAttribute("position", this.pos);
    this.geometry.setAttribute("symbol", this.ids);
    const group = new T.Points(this.geometry, mat);
    group.frustumCulled = false;
    group.renderOrder = 5;
    s.machines.group.add(group);
  }
  update(s: Session, dt: number) {
    const mode = s.wire.active
      ? "wire"
      : s.laying.active || s.piping.active || s.build.active || s.menu.isOpen
        ? "hide"
        : "status";
    this.next -= dt;
    if (this.next > 0 && this.mode === mode) return;
    this.mode = mode;
    this.next = 0.25;
    let count = 0;
    const { x, z } = s.player.pos;
    if (mode !== "hide")
      for (const { state: m, view } of s.machines.placed.values()) {
        const distance = (m.x - x) ** 2 + (m.z - z) ** 2;
        if (distance > (mode === "wire" ? 36 : 98) ** 2) continue;
        const logic = m.type === "logic_sensor" || m.type === "power_switch" || m.type === "sign_panel";
        const def = MACHINES[m.type];
        let key: Key;
        if (mode === "wire") {
          if (!s.machines.port(m.id, this.point)) continue;
          key = logic ? "logic" : "power";
        } else {
          if (!def.drawKW && !def.outputKW && !logic && !m.type.startsWith("storage")) continue;
          key = logic ? (m.signal ? "logic" : "idle") : signal(m);
          if (distance > 55 ** 2 && (key === "idle" || key === "run")) continue;
          this.point.set(m.x, view.group.position.y + heightOf(m) + 0.65, m.z);
        }
        this.pos.setXYZ(count, this.point.x, this.point.y, this.point.z);
        this.ids.setX(count, keys.indexOf(key));
        if (++count === this.ids.count) break;
      }
    this.geometry.setDrawRange(0, count);
    this.pos.needsUpdate = this.ids.needsUpdate = true;
  }
}
const sets = new WeakMap<Session, Beacons>();
export function indicators(s: Session, dt: number) {
  let set = sets.get(s);
  if (!set) {
    set = new Beacons(s);
    sets.set(s, set);
  }
  set.update(s, dt);
}
