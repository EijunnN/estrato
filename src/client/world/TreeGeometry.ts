import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { mulberry32 } from "../../shared/math";
import { Simplex2 } from "../../shared/noise";
import { Species } from "../../shared/vegetation";
import { GLSL_NOISE } from "../render/glsl";

export interface TreeParts {
  trunk: THREE.BufferGeometry | null;
  foliage: THREE.BufferGeometry;
}

/** Tapered tube along a polyline (trunks, limbs, twigs). */
function tube(points: THREE.Vector3[], r0: number, r1: number, radial: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = Math.max(2, (points.length - 1) * 3);
  const geo = new THREE.TubeGeometry(curve, segs, 1, radial, false);
  // TubeGeometry has constant radius: rescale rings by taper.
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const p = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const r = r0 + (r1 - r0) * t;
    curve.getPointAt(t, c);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      p.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(k, p.x, p.y, p.z);
    }
  }
  geo.deleteAttribute("uv");
  geo.computeVertexNormals();
  return geo;
}

/** Lumpy foliage blob with baked AO-ish vertex color (darker underneath / inside). */
function blob(center: THREE.Vector3, radius: number, detail: number, seed: number, canopyCenter: THREE.Vector3, tint: THREE.Color): THREE.BufferGeometry {
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(radius, detail);
  g.deleteAttribute("uv");
  g.deleteAttribute("normal");
  g = mergeVertices(g);
  const n = new Simplex2(seed);
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const dir = v.clone().normalize();
    const d = 1 + n.noise(dir.x * 2.1 + dir.y, dir.z * 2.1 - dir.y) * 0.22 + n.noise(dir.x * 5, dir.z * 5 + dir.y * 3) * 0.08;
    v.multiplyScalar(d);
    v.y *= 0.82;
    v.add(center);
    pos.setXYZ(i, v.x, v.y, v.z);
    // AO: underside and canopy core darker, top brighter.
    const up = dir.y * 0.5 + 0.5;
    const out = Math.min(1, v.clone().sub(canopyCenter).length() / (radius * 2.2));
    const k = 0.45 + 0.35 * up + 0.25 * out;
    col[i * 3] = tint.r * k;
    col[i * 3 + 1] = tint.g * k;
    col[i * 3 + 2] = tint.b * k;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

function cone(y: number, radius: number, height: number, radial: number, rot: number, tint: THREE.Color, shade: number): THREE.BufferGeometry {
  const g = new THREE.ConeGeometry(radius, height, radial, 2, true);
  g.deleteAttribute("uv");
  g.rotateY(rot);
  // Droop the rim a little for a softer silhouette.
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const py = pos.getY(i);
    const t = (py + height / 2) / height; // 0 rim .. 1 tip
    const rimDroop = (1 - t) * (1 - t) * 0.25 * radius;
    pos.setY(i, py + y - rimDroop);
    const k = (0.5 + 0.5 * t) * shade;
    col[i * 3] = tint.r * k;
    col[i * 3 + 1] = tint.g * k;
    col[i * 3 + 2] = tint.b * k;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

const BROADLEAF = new THREE.Color("#5f8f3a");
const SPIRE = new THREE.Color("#2f6b55");
const BUSH = new THREE.Color("#6a9a3c");

function broadleaf(lod: 0 | 1): TreeParts {
  const rand = mulberry32(911);
  const radial = lod === 0 ? 8 : 5;
  const top = new THREE.Vector3(0.25, 4.6, -0.1);
  const trunks = [tube([new THREE.Vector3(0, -0.4, 0), new THREE.Vector3(0.05, 1.6, 0.05), new THREE.Vector3(0.2, 3.2, -0.05), top], 0.34, 0.11, radial)];
  const canopy = new THREE.Vector3(0.2, 5.0, 0);
  const blobs: THREE.BufferGeometry[] = [];
  const limbs = lod === 0 ? 4 : 0;
  const ends: THREE.Vector3[] = [top.clone().add(new THREE.Vector3(0, 0.6, 0))];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rand() * 0.8;
    const startY = 2.5 + rand() * 1.0;
    const len = 1.6 + rand() * 0.8;
    const s = new THREE.Vector3(0.1, startY, 0);
    const e = new THREE.Vector3(Math.cos(a) * len, startY + 1.1 + rand() * 0.6, Math.sin(a) * len);
    ends.push(e);
    if (i < limbs) trunks.push(tube([s, s.clone().lerp(e, 0.5).add(new THREE.Vector3(0, 0.25, 0)), e], 0.12, 0.04, 5));
  }
  const detail = lod === 0 ? 2 : 1;
  ends.forEach((e, i) => blobs.push(blob(e.clone().add(new THREE.Vector3(0, 0.5, 0)), 1.35 + rand() * 0.5, detail, 100 + i, canopy, BROADLEAF)));
  if (lod === 0) blobs.push(blob(canopy.clone().add(new THREE.Vector3(0, 0.3, 0)), 1.7, detail, 77, canopy, BROADLEAF));
  return { trunk: mergeGeometries(trunks)!, foliage: mergeGeometries(blobs)! };
}

function spire(lod: 0 | 1): TreeParts {
  const radial = lod === 0 ? 7 : 5;
  const trunk = tube([new THREE.Vector3(0, -0.4, 0), new THREE.Vector3(0, 3.5, 0.05), new THREE.Vector3(-0.05, 8.2, 0)], 0.28, 0.05, radial);
  const tiers = lod === 0 ? 6 : 3;
  const cones: THREE.BufferGeometry[] = [];
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const r = 2.0 * (1 - t) + 0.45;
    const h = 2.6 - t * 0.9;
    cones.push(cone(2.2 + t * 5.6 + h / 2, r, h, lod === 0 ? 9 : 6, i * 0.7, SPIRE, 0.75 + 0.35 * t));
  }
  return { trunk, foliage: mergeGeometries(cones)! };
}

function bush(lod: 0 | 1): TreeParts {
  const rand = mulberry32(313);
  const c = new THREE.Vector3(0, 0.5, 0);
  const blobs: THREE.BufferGeometry[] = [];
  const count = lod === 0 ? 3 : 1;
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    const p = new THREE.Vector3(Math.cos(a) * 0.35 * (i ? 1 : 0), 0.45 + rand() * 0.2, Math.sin(a) * 0.35 * (i ? 1 : 0));
    blobs.push(blob(p, lod === 0 ? 0.6 + rand() * 0.25 : 0.85, lod === 0 ? 1 : 0, 500 + i, c, BUSH));
  }
  return { trunk: null, foliage: mergeGeometries(blobs)! };
}

export function createTreeParts(species: Species, lod: 0 | 1): TreeParts {
  switch (species) {
    case Species.Broadleaf:
      return broadleaf(lod);
    case Species.Spire:
      return spire(lod);
    default:
      return bush(lod);
  }
}

/** Bark: vertical fibrous streaks in object space. */
export function createBarkMaterial(color = "#56432f"): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.95 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBarkP;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBarkP = position;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vBarkP;\n${GLSL_NOISE}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float a = atan(vBarkP.z, vBarkP.x);
        float streak = vnoise2(vec2(a * 6.0, vBarkP.y * 1.2)) * 0.6 + vnoise2(vec2(a * 18.0, vBarkP.y * 4.0)) * 0.4;
        diffuseColor.rgb *= 0.65 + 0.55 * streak;`,
      );
  };
  m.customProgramCacheKey = () => "bark-v1";
  return m;
}

/**
 * Foliage: vertex-colored lumps, per-instance tint, GPU wind (sway + flutter),
 * world-space color breakup and a touch of fake translucency.
 */
export function createFoliageMaterial(time: THREE.IUniform<number>): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = time;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nvarying vec3 vLeafW;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip = vec3(instanceMatrix[3]);
        #else
          vec3 ip = vec3(0.0);
        #endif
        float hgt = max(position.y, 0.0) / 6.0;
        float sway = sin(uTime * 1.1 + ip.x * 0.21 + ip.z * 0.17) * 0.6 + sin(uTime * 2.3 + ip.z * 0.4) * 0.25;
        transformed.x += sway * 0.12 * hgt * hgt * 6.0;
        transformed.z += cos(uTime * 0.9 + ip.x * 0.3) * 0.06 * hgt * hgt * 6.0;
        transformed += normal * sin(uTime * 4.0 + position.x * 3.0 + position.z * 2.0 + ip.x) * 0.025;`,
      )
      .replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
        vec4 lw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          lw = instanceMatrix * lw;
        #endif
        vLeafW = (modelMatrix * lw).xyz;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vLeafW;\n${GLSL_NOISE}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float ln = vnoise3(vLeafW * 1.7) * 0.6 + vnoise3(vLeafW * 5.0) * 0.4;
        diffuseColor.rgb *= 0.7 + 0.55 * ln;`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * 0.07;`,
      );
  };
  m.customProgramCacheKey = () => "foliage-v1";
  return m;
}
