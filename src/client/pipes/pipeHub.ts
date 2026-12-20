import type * as THREE from "three";
import { machineGeometry } from "../machines/machineLibrary";

/** The hub's center height (machines.ts pipe_support.pipePort) and how much larger it is drawn, for the 0.25 m pipes. */
const HUB_Y = 1.2;
const GROW = 1.38;
/** Only the hub and the tops of the legs grow: the feet and their pads stay on the ground. */
const FROM_Y = 0.55;
let hub: THREE.BufferGeometry | null = null;

/**
 * The pipe support's model (tools/blender/machines/pipe_support.py) with its hub drawn GROW times larger about its
 * center, so the thick pipes (pipeGeometry.ts PIPE_R) plug into a drum wider than they are, flange on its face.
 */
export function pipeHubGeometry(): THREE.BufferGeometry {
  hub ??= growPipeHub(machineGeometry("pipe_support_body"));
  return hub;
}

export function growPipeHub(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = source.clone();
  const pos = g.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < FROM_Y) continue;
    pos.setXYZ(i, pos.getX(i) * GROW, HUB_Y + (y - HUB_Y) * GROW, pos.getZ(i) * GROW);
  }
  pos.needsUpdate = true;
  // GLB normals are normalized Int8. Accumulating tiny bevel faces into those
  // bytes rounds them to zero. Let Three allocate a fresh Float32 attribute.
  g.deleteAttribute("normal");
  g.computeVertexNormals();
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}
