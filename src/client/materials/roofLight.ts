import { type MeshStandardMaterial, Vector3 } from "three";
import type { StructureState } from "../../shared/data/structures";

// Local approximation of diffuse spill from the self-lit strips. No point lights or shadow passes.
const LIMIT = 12;
const sources = { value: Array.from({ length: LIMIT }, () => new Vector3()) };
const count = { value: 0 };

export function nearestRoofs(list: Iterable<StructureState>, eye: { x: number; z: number; y?: number }) {
  const near: { s: StructureState; d: number }[] = [];
  for (const s of list) {
    if (s.type !== "roof") continue;
    const d = (s.x - eye.x) ** 2 + (s.z - eye.z) ** 2 + (s.y - (eye.y ?? s.y) - 4) ** 2;
    if (d < 48 ** 2) near.push({ s, d });
  }
  near.sort((a, b) => a.d - b.d);
  count.value = Math.min(LIMIT, near.length);
  for (let i = 0; i < count.value; i++) {
    const { s } = near[i]!;
    sources.value[i]!.set(s.x, s.y - 0.42, s.z);
  }
}

/** Structure vertices are already transformed into hall space by applyIndustrial. */
export function roofLight(material: MeshStandardMaterial) {
  const before = material.onBeforeCompile.bind(material);
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => `${key}-hall`;
  material.onBeforeCompile = (s, r) => {
    before(s, r);
    Object.assign(s.uniforms, { uRoofs: sources, uRoofCount: count });
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
      varying float vRoofBounce;
      uniform int uRoofCount;
      uniform vec3 uRoofs[${LIMIT}];`,
      )
      .replace(
        "#include <fog_vertex>",
        `
      vRoofBounce=0.0;
      for(int i=0;i<uRoofCount;++i){
        vec3 delta=uRoofs[i]-vIndPos;
        float d2=dot(delta,delta);
        float facing=max(0.0,dot(vIndNrm,delta)*inversesqrt(1.0+d2));
        float falloff=max(0.0,1.0-d2/154.0);
        vRoofBounce+=falloff*falloff*(0.16+facing)*smoothstep(0.0,1.3,delta.y);
      }
      #include <fog_vertex>`,
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vRoofBounce;")
      .replace(
        "#include <aomap_fragment>",
        `#include <aomap_fragment>
       reflectedLight.indirectDiffuse+=vec3(0.32,0.25,0.17)*diffuseColor.rgb*min(vRoofBounce,1.35);`,
      );
  };
  return material;
}
