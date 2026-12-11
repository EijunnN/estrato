import * as THREE from "three";
import { solar } from "../../render/atmo/air";
import { GLSL_NOISE } from "../../render/glsl";

/**
 * Camera-facing billboards for machine effects, one per instance: the instance
 * attributes carry the center and size (`aData`: x, y, z, packed slot and size) and the color
 * with its opacity (`aTint`). Smoke blends normally under the scene's fog;
 * sparks add light in HDR (bloom picks them up) and ignore fog and tone mapping.
 */
export function createCloudMaterial(kind: "smoke" | "spark"): THREE.ShaderMaterial {
  const smoke = kind === "smoke";
  return new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), uSolar: solar },
    vertexShader: /* glsl */ `
      attribute vec4 aData;
      attribute vec4 aTint;
      varying vec2 vUv;
      varying vec2 vPhase;
      varying vec3 vSun;
      varying vec4 vTint;
      uniform vec3 uSolar;
      #include <fog_pars_vertex>
      void main() {
        vUv = position.xy * 2.0;
        vTint = aTint;
        vec4 mvPosition = viewMatrix * vec4(aData.xyz, 1.0);
        float slot=floor(aData.w/32.);
        float size=mod(aData.w,32.);
        vPhase=fract(slot*vec2(.618034,.4142136)+vec2(.37,.85))*51.+vec2(.18,-.24)*size;
        vSun=vec3((mat3(viewMatrix)*uSolar).xy,smoothstep(-.055,.23,uSolar.y));
        mvPosition.xy += position.xy * size;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec2 vPhase;
      varying vec3 vSun;
      varying vec4 vTint;
      ${smoke ? GLSL_NOISE : ""}
      #include <fog_pars_fragment>
      void main() {
        float r = length(vUv);
        if (r > 1.0 || vTint.a <= 0.0) discard;
        vec3 color=max(vTint.rgb,vec3(0.));
        ${
          smoke
            ? `
        vec2 p=vUv*2.35+vPhase;
        float n=vnoise2(p)*.67+vnoise2(p*2.54+3.2)*.33;
        float density=1.-smoothstep(.16,1.,r+.58*(.5-n));
        float a=density*(.51+.94*n)*(1.-smoothstep(.82,1.,r));
        float lit=clamp(.48+.54*dot(vUv,vSun.xy)+.42*(n-.5)+.15*vUv.y,0.,1.);
        vec3 scattering=mix(vec3(.52,.63,.79),vec3(1.4,1.27,1.08),lit);
        float gas=smoothstep(.23,.58,color.g-color.b);
        color*=mix(vec3(.065,.085,.18)+gas*vec3(.17,.26,.04),scattering,vSun.z);
        `
            : `
        float core=exp(-48.*r*r);
        float a=.48*exp(-5.*r*r)+.52*core;
        color+=vec3(4.,6.,5.)*core;
        `
        }
        gl_FragColor = vec4(color, clamp(vTint.a * a, 0.0, 1.0));
        ${smoke ? "#include <fog_fragment>" : ""}
      }`,
    transparent: true,
    depthWrite: false,
    fog: smoke,
    toneMapped: smoke,
    blending: smoke ? THREE.NormalBlending : THREE.AdditiveBlending,
  });
}
