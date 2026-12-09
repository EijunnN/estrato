import type * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { MachineType } from "../../shared/data/machines";
import { LIFT } from "../../shared/data/ports";
import { MACHINE_ANCHORS, type MachinePart, machineGeometry } from "../machines/machineLibrary";
import { pipeHubGeometry } from "../pipes/pipeHub";

/**
 * A lift's model for 1..4 floors (machines.glb has the one-floor tower, tools/blender/machines/lift.py): everything
 * above the middle of its window (the window's top, the upper mouth, the roof, the lamp) goes up 4 m a floor, so the
 * shaft, the window, its frame, rails and corner columns stretch to the full height; the bucket chain behind the
 * window is repeated, a whole number of bucket pitches apart, to fill it.
 */
const CUT = 2.85;

/** A machine part's model as this machine draws it: a lift as tall as its floors, a pipe support's hub grown for thick pipes. */
export function partGeometry(type: MachineType, name: MachinePart, floors = 1): THREE.BufferGeometry {
  if (type === "lift") return liftGeometry(name, floors);
  return type === "pipe_support" ? pipeHubGeometry() : machineGeometry(name);
}
const cache = new Map<string, THREE.BufferGeometry>();

export function liftGeometry(name: MachinePart, floors: number): THREE.BufferGeometry {
  const base = machineGeometry(name);
  const up = (Math.max(1, Math.min(LIFT.MAX_FLOORS, floors)) - 1) * LIFT.FLOOR_M;
  if (up <= 0) return base;
  const key = `${name}:${floors}`;
  const known = cache.get(key);
  if (known) return known;
  const out = name === "lift_belt" ? chain(base, up) : stretch(base, up);
  cache.set(key, out);
  return out;
}

/** Every vertex above CUT raised `up`. */
function stretch(base: THREE.BufferGeometry, up: number): THREE.BufferGeometry {
  const g = base.clone();
  const pos = g.getAttribute("position");
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > CUT) pos.setY(i, pos.getY(i) + up);
  pos.needsUpdate = true;
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/** The chain repeated up the taller window, each copy a whole number of pitches above the last (seamless). */
function chain(base: THREE.BufferGeometry, up: number): THREE.BufferGeometry {
  base.computeBoundingBox();
  const box = base.boundingBox;
  const pitch = MACHINE_ANCHORS.liftPitch;
  const tall = box ? box.max.y - box.min.y : 3;
  const every = Math.max(pitch, Math.floor(tall / pitch) * pitch);
  const copies: THREE.BufferGeometry[] = [];
  for (let k = 0; k * every < up; k++) copies.push(base.clone().translate(0, k * every, 0));
  copies.push(base.clone().translate(0, Math.floor(up / pitch) * pitch, 0));
  const g = mergeGeometries(copies) ?? base.clone();
  for (const c of copies) c.dispose();
  g.computeBoundingSphere();
  return g;
}
