import * as T from "three";
import type { Entry } from "../catalog";
import { astronaut, create } from "../model";
import { overlay } from "../overlays";
import { checked, el, input, select } from "../ui";
import { bounds, controls, draw, fit, renderer, root } from "./scene";

let models: ReturnType<typeof create>[] = [];
const instances: T.InstancedMesh[] = [];
const number = (n: number) => Math.round(n).toLocaleString("es-PE");
function measure(group: T.Group) {
  const size = new T.Box3().setFromObject(group).getSize(new T.Vector3());
  let vertices = 0,
    faces = 0,
    bytes = 0;
  const mats = new Set<T.Material>(),
    seen = new Set<ArrayBufferLike>(),
    textures = new Set<T.Texture>();
  group.traverse((m) => {
    if (!(m instanceof T.Mesh)) return;
    const g = m.geometry as T.BufferGeometry;
    vertices += g.attributes.position.count;
    faces += (g.index ?? g.attributes.position).count / 3;
    for (const a of [...Object.values(g.attributes), g.index]) {
      if (!a || seen.has(a.array.buffer)) continue;
      seen.add(a.array.buffer);
      bytes += a.array.buffer.byteLength;
    }
    for (const mat of [m.material].flat()) {
      mats.add(mat);
      for (const v of Object.values(mat)) if (v instanceof T.Texture) textures.add(v);
    }
  });
  el("stats").innerHTML =
    ["triángulos", "vértices", "materiales", "texturas"]
      .map((t, i) => `<span>${number([faces, vertices, mats.size, textures.size][i])} ${t}</span>`)
      .join("") +
    "<small>" +
    size
      .toArray()
      .map((n) => n.toFixed(2))
      .join(" × ") +
    " m · " +
    number(bytes / 1024) +
    " KiB de geometría</small><small id='calls'></small>";
  return size;
}
function stress(group: T.Group, n: number, spacing: number) {
  const cols = Math.ceil(Math.sqrt(n)),
    rows = Math.ceil(n / cols);
  group.updateMatrixWorld(true);
  group.traverseVisible((m) => {
    if (!(m instanceof T.Mesh)) return;
    const batch = new T.InstancedMesh(m.geometry, m.material, n);
    for (let i = 0; i < n; i++)
      batch.setMatrixAt(
        i,
        new T.Matrix4()
          .makeTranslation(
            ((i % cols) - (cols - 1) / 2) * spacing,
            0,
            (Math.floor(i / cols) - (rows - 1) / 2) * spacing,
          )
          .multiply(m.matrixWorld),
      );
    instances.push(batch);
    root.add(batch);
  });
}
export function layout(entries: Entry[], reset: boolean) {
  for (const m of models) m.dispose();
  for (const b of instances) b.dispose();
  instances.length = 0;
  root.clear();
  models = [];
  const hue = Number(input("hue").value),
    n = Number(select("copies").value);
  el("legend").hidden = !checked("ports") || n !== 1 || !entries.some((e) => e.kind === "machine");
  let offset = 0;
  for (const e of entries) {
    const item = create(e, hue, select("lod").selectedIndex === 1, select("state").selectedIndex);
    models.push(item);
    const { group, machine } = item;
    const box = new T.Box3().setFromObject(group);
    const size = models.length === 1 ? measure(group) : box.getSize(new T.Vector3());
    if (n > 1) {
      stress(group, n, Math.max(size.x, size.z) * 1.25);
      break;
    }
    if (machine && (checked("ports") || checked("collision")))
      group.add(overlay(machine, checked("ports"), checked("collision")));
    group.position.x = entries.length === 1 && !checked("human") ? 0 : offset - box.min.x;
    offset += size.x + Math.max(0.4, size.x * 0.18);
    root.add(group);
  }
  if (checked("human") && n === 1) {
    const avatar = astronaut(hue);
    avatar.position.x = offset + 0.4;
    root.add(avatar);
  }
  const mid = new T.Box3().setFromObject(root).getCenter(new T.Vector3()).x;
  if (root.children.length > 1 && n === 1) for (const child of root.children) child.position.x -= mid;
  bounds();
  if (reset) fit();
}
let last = performance.now(),
  frames = 0,
  start = last;
export function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!instances.length) for (const m of models) m.tick(dt);
  controls.update(dt);
  draw();
  frames++;
  if (now - start > 600) {
    el("fps").textContent = `${number((frames * 1000) / (now - start))} FPS`;
    const calls = document.getElementById("calls");
    if (calls)
      calls.textContent = `${renderer.info.render.calls} llamadas · ${number(renderer.info.render.triangles)} triángulos en escena`;
    frames = 0;
    start = now;
  }
  requestAnimationFrame(frame);
}
