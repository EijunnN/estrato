import * as T from "three";
import { machineColliders } from "../client/machines/footprint";
import type { MachineView } from "../client/machines/MachineView";
import { CABLE_PORTS, machineGeometry } from "../client/machines/machineLibrary";
import { bodyOf } from "../client/machines/shape/body";
import { MACHINES } from "../shared/data/machines";
import type { MachineState } from "../shared/net/protocol";

const dot = new T.SphereGeometry(1, 16, 12),
  box = new T.BoxGeometry(),
  cylinder = new T.CylinderGeometry(1, 1, 1, 24);
const wall = new T.MeshBasicMaterial({
  wireframe: true,
  color: 0xff5478,
  transparent: true,
  opacity: 0.33,
  depthTest: true,
  depthWrite: false,
});
const colors = [0xffd24b, 0x33bfff, 0x46ff96, 0xff7844].map(
  (color) => new T.MeshBasicMaterial({ color, depthTest: false }),
);
export function overlay(view: MachineView, ports: boolean, collision: boolean) {
  const g = new T.Group(),
    type = view.type,
    d = MACHINES[type];
  if (ports) {
    const mark = (v: { x: number; y: number; z: number }, i: number) => {
      const m = new T.Mesh(dot, colors[i]);
      m.position.set(v.x, v.y, v.z);
      m.scale.setScalar(Math.min(0.19, d.radius * 0.095));
      m.renderOrder = 10;
      g.add(m);
    };
    const a = CABLE_PORTS[type];
    if (a) mark(a, 0);
    for (const p of d.fluidPorts ?? (d.pipePort ? [d.pipePort] : [])) mark(p, 1);
    for (const p of d.ports) mark(p, p.kind === "in" ? 2 : 3);
  }
  if (collision) {
    const m: MachineState = {
      id: 1,
      type,
      x: 0,
      z: 0,
      rot: 0,
      hue: 0,
      node: null,
      ore: null,
      stored: 0,
      fuel: {},
      burn: 0,
      working: false,
      powered: false,
      load: 0,
      recipe: null,
      input: {},
      output: {},
      progress: 0,
      items: {},
      water: 0,
    };
    const full = [...view.meshes].map(([key, mesh]) => {
      const geo = machineGeometry(key);
      if (mesh.geometry === geo) return mesh;
      const clone = mesh.clone();
      clone.geometry = geo;
      return clone;
    });
    const body = bodyOf(full, d.onWater);
    for (const c of machineColliders(m, 0, body).flatMap((c) => c.parts?.() ?? [c])) {
      const b = c.box,
        v = new T.Mesh(b ? box : cylinder, wall);
      v.position.set(c.x, (c.top + c.bottom) / 2, c.z);
      v.scale.set(b ? 2 * b.hx : c.radius, c.top - c.bottom, b ? 2 * b.hz : c.radius);
      if (b) v.rotation.y = Math.atan2(b.sin, b.cos);
      g.add(v);
    }
  }
  return g;
}
