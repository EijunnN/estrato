import * as THREE from "three";
import { ROBOTS } from "../../shared/robots/robots";

/**
 * A roboport's coverage as a hologram: a bright ring on the ground at ROBOTS.RANGE with a faint wall over it, drawn
 * over the terrain so it reads on any slope. Shown around the roboport being placed.
 */
export function zoneRing(radius: number = ROBOTS.RANGE): THREE.Group {
  const look = { color: "#4fe0ff", transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide };
  const flat = new THREE.MeshBasicMaterial({ ...look, opacity: 0.85, depthTest: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(radius - 0.8, radius, 192).rotateX(-Math.PI / 2), flat);
  const veil = new THREE.MeshBasicMaterial({ ...look, opacity: 0.2, blending: THREE.AdditiveBlending });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 7, 192, 1, true).translate(0, 3.5, 0), veil);
  const group = new THREE.Group();
  ring.renderOrder = wall.renderOrder = 80;
  ring.frustumCulled = wall.frustumCulled = false;
  group.add(ring, wall);
  group.visible = false;
  return group;
}
