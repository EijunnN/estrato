import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { type BlockKind, GRID, HOLD_R, SITE, sites } from "../../../shared/horizon/deep";
import type { HState } from "../../../shared/horizon/model";
import { additive, type HzPart, lamp, many, paint, part } from "./models";

const steel = new T.MeshStandardMaterial({ color: 0x27303a, metalness: 0.78, roughness: 0.4 });
const dark = new T.MeshStandardMaterial({ color: 0x0d1116, metalness: 0.55, roughness: 0.62 });
const strip = new T.MeshBasicMaterial({ color: new T.Color(2.3, 1.25, 0.42), toneMapped: false });
const box = (w: number, h: number, d: number, x: number, y: number, z: number): T.BufferGeometry =>
  new T.BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z);
const merged = (list: T.BufferGeometry[], m: T.Material) => new T.Mesh(mergeGeometries(list), m);

/** The core platform every base starts from: 24 m of deck over a keel, its lockers, mast and the gangway to the ship. */
function core() {
  const g = new T.Group();
  const frame = [
    box(24.6, 0.5, 24.6, 0, -0.31, 0),
    box(3, 0.3, 9, 0, -0.2, 0)
      .rotateY(Math.PI / 2)
      .translate(15, 0, 0),
  ];
  const plates: T.BufferGeometry[] = [];
  const lights: T.BufferGeometry[] = [];
  for (const x of [-GRID, 0, GRID])
    for (const z of [-GRID, 0, GRID]) plates.push(box(7.5, 0.08, 7.5, x, -0.04, z), box(1.1, 0.5, 1.1, x, -0.9, z));
  for (const s of [-1, 1]) {
    lights.push(box(24.6, 0.07, 0.1, 0, -0.03, s * 12.2), box(0.1, 0.07, 24.6, s * 12.2, -0.03, 0));
    frame.push(box(8.6, 0.1, 0.1, 15.3, 1.05, s * 1.45), box(0.1, 1.1, 0.1, 19.4, 0.5, s * 1.45));
    for (const q of [-1, 1]) {
      frame.push(box(0.5, 2.2, 0.5, s * 11.8, 0.85, q * 11.8), box(0.7, 6.2, 0.7, s * 6, -3.4, q * 6));
      frame.push(new T.SphereGeometry(1.9, 14, 10).toNonIndexed().translate(s * 6, -6.4, q * 6));
      lights.push(box(0.26, 0.26, 0.26, s * 11.8, 2.1, q * 11.8));
    }
  }
  frame.push(new T.CylinderGeometry(2.4, 3.2, 5.4, 12).toNonIndexed().translate(0, -3.3, 0));
  frame.push(new T.CylinderGeometry(0.16, 0.22, 9, 6).toNonIndexed().translate(-10.2, 4.5, -10.2));
  for (let i = 0; i < 4; i++) plates.push(box(1.3, 1.1 + (i % 2) * 0.4, 1, -10.6 + i * 1.45, 0.55 + (i % 2) * 0.2, 11));
  plates.push(box(2.6, 1.1, 0.9, 0, 0.55, -10.4));
  lights.push(box(2.2, 0.5, 0.05, 0, 0.75, -9.93), box(0.3, 0.3, 0.3, -10.2, 9.1, -10.2));
  g.add(merged(frame, steel), merged(plates, dark), merged(lights, strip));
  return g;
}
const tile = () =>
  mergeGeometries([
    box(7.84, 0.3, 7.84, 0, -0.21, 0),
    box(7.2, 0.07, 7.2, 0, -0.03, 0),
    ...[-1, 1].flatMap((s) => [box(7.84, 0.16, 0.2, 0, -0.02, s * 3.82), box(0.2, 0.16, 7.84, s * 3.82, -0.02, 0)]),
  ]);
/** Each module's body, how high its origin sits over the deck, and the part of it that lights. */
const PROPS: Partial<Record<BlockKind, [HzPart, number, HzPart?]>> = {
  anchor: ["anchor_body", 0, "anchor_core"],
  beacon: ["beacon_body", 1.25, "beacon_glow"],
  depot: ["depot_body", 1.55],
  bay: ["bay_body", 1.95],
  forge: ["forge_body", 1.85, "forge_glow"],
};

/** The deep base as the server has it: the platform, every module, the reach of each anchor and the research points. */
export class Base {
  readonly group = new T.Group();
  private readonly tiles = new T.InstancedMesh(tile(), steel, 124);
  private readonly bodies = new Map<BlockKind, T.InstancedMesh>();
  private readonly glows = new Map<BlockKind, T.InstancedMesh>();
  private readonly reach = new T.InstancedMesh(
    new T.TorusGeometry(HOLD_R, 0.14, 3, 72).rotateX(Math.PI / 2),
    additive(0.3, 0.8, 1, 0.07),
    24,
  );
  private readonly marks: T.Mesh[] = [];
  private readonly shadow = new T.Mesh(new T.BoxGeometry(1, 1, 1), additive(0.4, 1, 0.8, 0.3));
  private key = "";
  constructor() {
    this.tiles.frustumCulled = this.reach.frustumCulled = false;
    this.shadow.visible = false;
    this.group.add(core(), this.tiles, this.reach, this.shadow);
    for (const [kind, [name, , glow]] of Object.entries(PROPS) as [BlockKind, [HzPart, number, HzPart?]][]) {
      const m = many(name, 124, paint());
      this.bodies.set(kind, m);
      this.group.add(m);
      if (!glow) continue;
      const l = many(glow, 124, lamp());
      this.glows.set(kind, l);
      this.group.add(l);
    }
    for (let i = 0; i < 3; i++) {
      const mark = part("probe_glow", additive(0.4, 0.9, 1, 0.9));
      mark.add(new T.Mesh(new T.TorusGeometry(SITE.R, 0.1, 3, 48).rotateX(Math.PI / 2), mark.material));
      this.marks.push(mark);
      this.group.add(mark);
    }
  }
  /** A translucent cell (or nothing) where the next module would go; green when it can, red when it cannot. */
  ghost(at: { x: number; z: number } | null, ok = true) {
    this.shadow.visible = !!at;
    if (!at) return;
    this.shadow.position.set(at.x, 1.2, at.z);
    this.shadow.scale.set(7.6, 2.6, 7.6);
    (this.shadow.material as T.MeshBasicMaterial).color.setRGB(ok ? 0.3 : 1.2, ok ? 1 : 0.2, ok ? 0.75 : 0.15);
  }
  update(h: HState, seed: number, t: number) {
    const key = h.base.map((b) => b.kind + b.x + b.z).join();
    const m = new T.Matrix4();
    const all = [this.tiles, this.reach, ...this.bodies.values(), ...this.glows.values()];
    if (key !== this.key) {
      this.key = key;
      for (const mesh of all) mesh.count = 0;
      for (const b of h.base) {
        this.tiles.setMatrixAt(this.tiles.count++, m.makeTranslation(b.x, 0, b.z));
        const prop = PROPS[b.kind];
        if (!prop) continue;
        m.makeTranslation(b.x, prop[1], b.z);
        const body = this.bodies.get(b.kind)!;
        body.setMatrixAt(body.count++, m);
        const glow = this.glows.get(b.kind);
        glow?.setMatrixAt(glow.count++, m);
        if (b.kind === "anchor" && this.reach.count < 24)
          this.reach.setMatrixAt(this.reach.count++, m.makeTranslation(b.x, 0.1, b.z));
      }
      for (const mesh of all) mesh.instanceMatrix.needsUpdate = true;
    }
    const pulse = 0.75 + 0.25 * Math.sin(t * 2.2);
    const c = new T.Color();
    for (const [kind, glow] of this.glows) {
      const mine = h.base.filter((b) => b.kind === kind);
      mine.forEach((b, i) => {
        if (kind === "anchor") c.setRGB(0.5 * pulse, 1.5 * pulse, 2.2 * pulse);
        else if (kind === "beacon") c.setScalar(Math.sin(t * 3 + b.x) > 0.6 ? 2.4 : 0.15);
        else c.setRGB(2.2, 1.2, 0.4).multiplyScalar(b.cycle ? 0.4 + 0.6 * pulse : 0.08);
        glow.setColorAt(i, c);
      });
      if (glow.instanceColor) glow.instanceColor.needsUpdate = true;
    }
    sites(seed).forEach((s, i) => {
      const mark = this.marks[i]!;
      const ready = h.clock >= (h.sites[i] ?? 0);
      mark.position.set(s.x, s.y, s.z);
      mark.rotation.y = t * 0.4;
      (mark.material as T.MeshBasicMaterial).opacity = ready ? 0.55 + 0.35 * Math.sin(t * 3 + i) : 0.12;
    });
  }
}
