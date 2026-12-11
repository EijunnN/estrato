import { Vector3, type WebGLProgramParametersWithUniforms } from "three";
import { WORLD } from "../../../shared/data/constants";

/** Actual solar elevation, even when the key light has switched to the gas giant. */
export const solar = { value: new Vector3(0, 1, 0) };

/** Integrate a low haze layer at the midpoint of the view ray. Let toxic fog take over completely. */
export function aerial(shader: WebGLProgramParametersWithUniforms) {
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <fog_pars_vertex>",
      `#include <fog_pars_vertex>
    #ifdef FOG_EXP2
      uniform float fogDensity;
    #endif`,
    )
    .replace(
      "#include <fog_vertex>",
      `#include <fog_vertex>
    #if defined(USE_FOG) && defined(FOG_EXP2)
      float airY = cameraPosition.y + 0.5 * (vec4(mvPosition.xyz,0.0) * viewMatrix).y;
      float haze = mix(1.23,0.79,smoothstep(${WORLD.SEA_LEVEL.toFixed(1)},30.0,airY));
      vFogDepth *= mix(haze,1.0,smoothstep(0.0042,0.007,fogDensity));
    #endif`,
    );
}
