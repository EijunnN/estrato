import { DISK } from "./lens/disk";

/** Shared tangent plane in shadow radii. The same projection follows a reflected water ray. */
export const DISK_GLSL = /* glsl */ `
vec2 diskPlane(vec3 ray, vec3 axis) {
  vec3 right = normalize(cross(axis,vec3(0.,1.,0.)));
  vec3 up = cross(right,axis);
  vec2 p = vec2(dot(ray,right),dot(ray,up)) / (.192 * max(.25,dot(ray,axis)));
  return mat2(.979,-.204,.204,.979)*p;
}

// Apparent distance to the folded far side of the disk. Smooth union keeps the shoulders tangent.
float arcDistance(vec2 p, float r) {
  float rim = r-1.;
  float plane = abs(p.y)-.026*abs(p.x);
  float k = max(.0,.34-abs(rim-plane));
  return min(rim,plane)-k*k/1.36;
}
float ribbon(vec2 p) {
  return p.y+.148/(1.+.28*p.x*p.x);
}
vec3 reflectedDisk(vec3 ray, vec3 axis) {
  if(dot(ray,axis)<.64) return vec3(0.);
  vec2 p=diskPlane(ray,axis);
  float r=length(p);
  float a=abs(arcDistance(p,r));
  float f=abs(ribbon(p));
  float hot=exp(-f*8.)+.64*exp(-a*10.);
  return vec3(1.,.35,.092)*hot*(1.-smoothstep(1.,5.,r));
}
`;

export const SINGULARITY_GLSL = /* glsl */ `
#ifdef SINGULARITY
${DISK_GLSL}
#if TRACE_DISK
float diskTime(){return uTime;}
float noiseAt(vec2 p){return vnoise2(p);}
vec3 backgroundLight(vec3 d){
  if(uNight<=.01 || d.y<=0.) return vec3(0.);
  return stars(d)*uNight*smoothstep(.0,.12,d.y);
}
${DISK}
#else
// A bounded thin lens. Only directions sampling the star field are bent.
vec3 lensRay(vec3 ray,vec3 axis,float r) {
  float bend=(1.-smoothstep(1.3,4.1,r))*1.53/max(r*r,1.);
  return normalize(ray-(ray-axis*dot(ray,axis))*bend);
}

vec3 plasma(float offset,float along,float speed,float width) {
  float t=uTime*speed;
  vec2 flow=vec2(along*1.8-t,offset*13.);
  float eddy=vnoise2(flow);
  float y=offset/width+.013*(eddy-.5);
  float grain=vnoise2(vec2(along*3.-t*1.5,y*74.+eddy));
  float heat=exp(-abs(y)*18.)*(.72+.44*eddy+.40*grain);
  float vapor=exp(-abs(y)*5.5)*(.32+.64*eddy);
  float threads=.5+.5*cos(y*146.+grain*2.+eddy*3.);
  vec3 color=vec3(.65,.018,.061)*vapor+vec3(2.65,.32,.025)*heat;
  color+=vec3(2.9,1.88,.81)*heat*heat;
  return color*(.68+.32*threads);
}

vec3 singularity(vec2 p,float r,vec3 background,out float mask,out float radiance){
  if(r>5.1){mask=0.;radiance=0.;return background;}
  float x=p.x;
  float a=arcDistance(p,r);
  float f=ribbon(p);
  float outer=1.-smoothstep(1.1,5.1,r);
  float side=.86+.34*smoothstep(-2.,1.6,x);
  float back=smoothstep(-.18,.26,p.y);
  float hole=1.-smoothstep(.96,1.01,r);
  vec3 disk=vec3(0.);
  if(abs(a)<.86 || abs(f)<1.) {
    float wing=smoothstep(.8,1.7,abs(x));
    disk=plasma(a-.025,x,.085,mix(.57,.95,back))*(.35+.65*back);
    disk*=smoothstep(-.094,-.01,a);
    vec3 stream=plasma(f,x,-.13,1.14+.48*wing);
    disk+=stream*(1.-.58*wing)*(1.-smoothstep(.06,.21,f));
    // Cooler underside and the thin, strongly lensed inner image.
    disk+=vec3(.81,.11,.14)*exp(-abs(f+.12)*15.)*vnoise2(vec2(x*2.+uTime*.06,f*31.));
    disk+=vec3(1.5,.57,.14)*exp(-abs(r-.962)*108.);
  }
  float skyGlow=exp(-abs(r-1.)*2.4);
  float mist=vnoise3(vec3(p*1.5,uTime*.006));
  vec3 halo=vec3(.29,.048,.021)*skyGlow+vec3(.078,.023,.18)*mist*exp(-abs(r-1.66)*1.6);
  // Stretched pinpoints and discontinuous violet arcs around the critical curve.
  vec2 tangent=p/max(.01,r);
  float tracks=vnoise2(vec2(r*46.,2.));
  float knots=vnoise3(vec3(tangent*4.,r*8.+uTime*.012));
  float trails=smoothstep(.67,.95,tracks)*smoothstep(.45,.81,knots);
  halo+=vec3(.17,.18,.52)*trails*uNight*exp(-abs(r-1.44)*1.67);
  vec3 glow=(disk*side+halo*smoothstep(.90,1.04,r))*outer;
  float dusk=1.-smoothstep(.0,.48,uSunDir.y);
  radiance=glow.r;
  mask=max(hole,smoothstep(.04,.8,radiance));
  return background*(1.-mask)+glow*mix(.44,1.,dusk);
}
#endif
#endif
`;
