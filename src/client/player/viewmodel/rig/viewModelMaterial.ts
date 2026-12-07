import * as THREE from "three";

/**
 * Patch a material so its depth is compressed into the nearest 5% of the depth
 * range: the first-person rig never clips into world geometry, with no extra
 * render pass or depth clear.
 */
export function viewModelMaterial(params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial(params);
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      "#include <project_vertex>",
      "#include <project_vertex>\ngl_Position.z = gl_Position.z * 0.05 - 0.95 * gl_Position.w;",
    );
  };
  m.customProgramCacheKey = () => "viewmodel-v1";
  return m;
}
