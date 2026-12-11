/** Value noise with its exact UV gradient. Reuse the same four hashes for albedo and bump. */
export const GLSL_RELIEF = /* glsl */ `
vec3 relief(vec2 p) {
  vec2 i=floor(p), f=fract(p), u=f*f*(3.0-2.0*f);
  float a=hash12(i), b=hash12(i+vec2(1,0)), c=hash12(i+vec2(0,1)), d=hash12(i+1.0);
  float k=a-b-c+d;
  return vec3(a+(b-a)*u.x+(c-a)*u.y+k*u.x*u.y,
    6.0*f*(1.0-f)*(vec2(b-a,c-a)+k*u.yx));
}

// Raked beds interrupted by narrow mineral fractures. Return height and derivatives in the projection plane.
vec3 beds(vec2 p, float detail) {
  vec3 cut=relief(p*vec2(0.68,1.25));
  vec3 chips=mix(vec3(0.5,0.0,0.0),relief(p*vec2(7.8,15.0)),detail);
  vec3 seam=relief(p*vec2(2.3,0.85)+cut.x*0.32+chips.x*0.12);
  float phase=p.y*5.3+cut.x*3.5;
  float delta=seam.x-0.48;
  float crack=1.0-smoothstep(0.0,0.065,abs(delta));
  float q=clamp(abs(delta)/0.065,0.0,1.0);
  vec2 slope=cut.yz*vec2(0.68,1.25);
  vec2 facets=chips.yz*vec2(7.8,15.0);
  vec2 fracture=seam.yz*vec2(2.3,0.85)+(seam.y+seam.z)*(0.32*slope+0.12*facets);
  vec2 grad=0.22*cos(phase)*(vec2(0,5.3)+3.5*slope)+0.4*slope+0.15*facets
    +0.26*sign(delta)*6.0*q*(1.0-q)/0.065*fracture;
  return vec3(0.3+0.22*sin(phase)+0.4*cut.x-0.26*crack+0.15*(chips.x-0.5),grad);
}

vec4 strata(vec3 p, vec3 n, float detail) {
  vec3 w=n*n; w*=w;
  w/=max(dot(w,vec3(1)),0.001);
  vec3 x=beds(p.zy,detail)*w.x, y=beds(p.xz,detail)*w.y, z=beds(p.xy,detail)*w.z;
  return vec4(x.x+y.x+z.x, y.y+z.y, x.z+z.z, x.y+y.z);
}
`;
