import * as T from "three";
import { MACHINES, type MachineType, SKIRT_DEPTH } from "../../../shared/data/machines";
import type { Heightfield } from "../../../shared/rules/beltCurve";
import type { MachineView } from "../MachineView";
import { MACHINE_PARTS } from "../machineLibrary";

type Seat = { x: number; z: number };
const seats = new WeakMap<T.BufferGeometry, Seat[]>();
const shells = new WeakMap<T.BufferGeometry, T.BufferGeometry>();

// Blender's skirt() is concrete (roughness .92) extending 80 cm below the
// installation plane. Find its actual corners even on polygonal plinths.
function corners(g: T.BufferGeometry) {
  const cached = seats.get(g);
  if (cached) return cached;
  const p = g.getAttribute("position"),
    r = g.getAttribute("_rough");
  const points: Seat[] = [];
  if (r)
    for (let i = 0; i < p.count; i++) {
      if (Math.abs(p.getY(i) + SKIRT_DEPTH) > 0.015 || Math.abs(r.getX(i) - 0.92) > 0.01) continue;
      points.push({ x: p.getX(i), z: p.getZ(i) });
    }
  const anchors: Seat[] = [];
  if (points.length) {
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const score = (v: Seat) => sx * v.x + sz * v.z;
        const best = Math.max(...points.map(score));
        const edge = points.filter((v) => best - score(v) < 0.025);
        const mean = (key: keyof Seat) => edge.reduce((sum, v) => sum + v[key], 0) / edge.length;
        anchors.push({ x: mean("x") - sx * 0.095, z: mean("z") - sz * 0.095 });
      }
  }
  seats.set(g, anchors);
  return anchors;
}

/** Replace the buried apron with a thin steel sill. Keep authored socket,
 * conveyor and animated part heights intact. Shared across all placements. */
export function sill(source: T.BufferGeometry) {
  const cached = shells.get(source);
  if (cached) return cached;
  const g = source.clone();
  const pos = g.getAttribute("position"),
    rough = g.getAttribute("_rough");
  const metal = g.getAttribute("_metal"),
    color = g.getAttribute("color");
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < 0) pos.setY(i, y * 0.035);
    if (y > 0.52 || Math.abs(rough.getX(i) - 0.92) > 0.045) continue;
    const shade = color.getY(i);
    color.setXYZ(i, shade * 0.46, shade * 0.61, shade * 0.77);
    rough.setX(i, 0.46);
    metal.setX(i, 0.66);
  }
  g.computeBoundingBox();
  g.computeBoundingSphere();
  shells.set(source, g);
  return g;
}

const cylinder = new T.CylinderGeometry(1, 1, 1, 8);
const material = new T.MeshStandardMaterial({ roughness: 0.43, metalness: 0.6 });
const steel = 0x9caebd,
  graphite = 0x344453,
  safety = 0xff952c;

export function mountHardware(
  g: T.BufferGeometry,
  type: MachineType,
  base: T.Vector3,
  rot: number,
  deck: boolean,
  ground: Heightfield,
) {
  const def = MACHINES[type];
  if (def.onWater || def.onDeposit || type === "rail_pillar" || type === "support" || type === "pipe_support") return;
  const pads = corners(g);
  if (!pads.length) return;
  const c = Math.cos(rot),
    s = Math.sin(rot);
  const mesh = new T.InstancedMesh(cylinder, material, pads.length * 10);
  const transform = new T.Matrix4(),
    color = new T.Color();
  let index = 0;
  const scale = Math.min(1, def.radius * 0.88);
  for (const { x, z } of pads) {
    const floor = deck ? 0 : ground.height(base.x + x * c + z * s, base.z - x * s + z * c) - base.y;
    if (floor > 0.11) continue;
    function drum(radius: number, y: number, h: number, tint: number, dx = 0, dz = 0) {
      const r = radius * scale;
      transform.makeScale(r, h, r).setPosition(x + dx * scale, y, z + dz * scale);
      mesh.setMatrixAt(index, transform);
      mesh.setColorAt(index++, color.setHex(tint));
    }
    const gap = Math.max(0, -floor);
    drum(0.31, floor + 0.015, deck ? 0.065 : 0.14, graphite);
    drum(0.265, floor + 0.068, 0.045, steel);
    if (gap > 0.09) {
      mesh.userData.extended = true;
      drum(0.123, -gap / 2, gap + 0.08, steel);
      drum(0.188, -gap * 0.21, gap * 0.48 + 0.05, graphite);
      drum(0.195, -gap * 0.42, 0.046, safety);
      drum(0.178, floor + 0.116, 0.062, graphite);
    }
    for (const [dx, dz] of [
      [0.214, 0],
      [-0.214, 0],
      [0, 0.214],
      [0, -0.214],
    ] as const) {
      drum(0.041, floor + 0.117, 0.056, steel, dx, dz);
    }
  }
  mesh.count = index;
  mesh.receiveShadow = true;
  return mesh;
}

export function installMount(view: MachineView, ground: Heightfield, deck: boolean) {
  const body = view.meshes.get(MACHINE_PARTS[view.type][0])!;
  const hardware = mountHardware(body.geometry, view.type, view.group.position, view.group.rotation.y, deck, ground);
  if (hardware) {
    body.geometry = sill(body.geometry);
    view.group.add(hardware);
  }
  return hardware;
}
