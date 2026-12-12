import type { Texture, WebGLProgramParametersWithUniforms } from "three";

export const AO_LAYER = 7;
export const aoMap: { value: Texture | null } = { value: null };
export const aoActive = { value: false };

/** Occlude reflected light only. Keep emission, fog and overlays out of the calculation. */
export function receiveAo(shader: WebGLProgramParametersWithUniforms, terrain = false) {
  Object.assign(shader.uniforms, { uAmbientMap: aoMap, uAmbientActive: aoActive });
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      `#include <common>
 uniform sampler2D uAmbientMap;
 uniform bool uAmbientActive;`,
    )
    .replace(
      "#include <opaque_fragment>",
      `
 if(uAmbientActive && vViewPosition.z<58.0){
   float visibility=texelFetch(uAmbientMap,ivec2(gl_FragCoord.xy),0).r;
   float cavity=clamp(1.-visibility,0.,.52);
   float response=1.-clamp(luminance(outgoingLight)*.7,0.,1.);
   outgoingLight-=max(outgoingLight-totalEmissiveRadiance,vec3(0.))*cavity*response*${terrain ? ".54" : "1."};
 }
 #include <opaque_fragment>`,
    );
}
