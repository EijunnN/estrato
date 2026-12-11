import type { WebGLProgramParametersWithUniforms } from "three";
import { solar } from "./air";

export const cloudTime = { value: 0 };

/** Sample once per vertex. Even the coarse terrain grid resolves a 175 m shadow. */
export function cloudShadow(s: WebGLProgramParametersWithUniforms) {
  Object.assign(s.uniforms, { uSolar: solar, uCloudTime: cloudTime });
  s.vertexShader = s.vertexShader
    .replace(
      "#include <common>",
      `#include <common>
 uniform float uCloudTime;
 uniform vec3 uSolar;
 varying float vCloud;
 float cloudHash(vec2 p){
   vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
   q+=dot(q,q.yzx+19.19);
   return fract((q.x+q.y)*q.z);
 }`,
    )
    .replace(
      "#include <fog_vertex>",
      `#include <fog_vertex>
 vec2 groundXZ=cameraPosition.xz+(vec4(mvPosition.xyz,0.)*viewMatrix).xz;
 vec2 qCloud=(groundXZ-vec2(1.12,.58)*uCloudTime)/175.+vec2(4.6,7.3);
 vec2 iCloud=floor(qCloud), fCloud=smoothstep(vec2(0.),vec2(1.),fract(qCloud));
 float shade=mix(mix(cloudHash(iCloud),cloudHash(iCloud+vec2(1,0)),fCloud.x),
 mix(cloudHash(iCloud+vec2(0,1)),cloudHash(iCloud+1.),fCloud.x),fCloud.y);
 vCloud=1.-.21*smoothstep(.24,.69,shade)*smoothstep(.0,.45,uSolar.y);`,
    );
  s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vCloud;").replace(
    "#include <aomap_fragment>",
    `#include <aomap_fragment>
 reflectedLight.directDiffuse*=vCloud;
 reflectedLight.indirectDiffuse*=mix(1.,vCloud,.6);`,
  );
}
