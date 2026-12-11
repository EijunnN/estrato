import * as THREE from "three";

/** Three tapered ribbons sharing a root. Two intermediate joints give each blade a different quadratic arch. */
export function tuftGeometry() {
  const geo = new THREE.InstancedBufferGeometry();
  const vertices: number[] = [],
    uv: number[] = [],
    indices: number[] = [],
    normals: number[] = [];
  for (const [yaw, height, arch] of [
    [0, 1, 0.13],
    [2.15, 0.78, 0.24],
    [4.35, 0.89, 0.19],
  ] as const) {
    const start = vertices.length / 3;
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    for (const t of [0, 0.34, 0.68, 1]) {
      for (const side of t === 1 ? [0] : [-1, 1]) {
        const width = side * (0.034 - 0.026 * t);
        const lean = 0.018 + arch * t * t;
        vertices.push(width * c - lean * s, t * height, width * s + lean * c);
        normals.push(-s, 0, c);
        uv.push(0.5 + side * 0.5, t);
      }
    }
    for (const i of [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]) indices.push(start + i);
  }
  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  return geo;
}
