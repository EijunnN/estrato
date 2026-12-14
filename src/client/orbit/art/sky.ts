import * as T from "three";
import { DISK } from "../../render/sky/lens/disk";

// Tileable noise for the multi-scale coastline, cloud decks and accretion filaments.
function field() {
  const bytes = new Uint8Array(256 * 256);
  let seed = 793;
  for (let i = 0; i < bytes.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    bytes[i] = seed >>> 24;
  }
  const map = new T.DataTexture(bytes, 256, 256, T.RedFormat);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}
export function cosmos(deep = false) {
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    defines: { DEEP_SPACE: deep ? 1 : 0 },
    depthWrite: false,
    uniforms: { time: { value: 0 }, alt: { value: 1 }, grain: { value: field() } },
    vertexShader: `varying vec3 ray;
 void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
 varying vec3 ray;
 uniform float time,alt;
 uniform sampler2D grain;
 float noiseAt(vec2 p){return texture2D(grain,p/256.).r;}
 float fractal(vec2 p){
 float a=.51,n=0.;
 for(int i=0;i<7;i++){n+=a*noiseAt(p);p=mat2(1.62,1.25,-1.25,1.62)*p+18.;a*=.49;}
 return n;
 }
 float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 vec3 stars(vec3 d,float scale,float threshold){
 vec3 u=d*scale;
 float h=hash(floor(u)),r=length(fract(u)-.5);
 return mix(vec3(.54,.74,1.),vec3(1.,.83,.64),fract(h*307.))*smoothstep(threshold,1.,h)*(exp(-r*r*52.)*3.+.16*exp(-r*r*8.));
 }
 vec3 backgroundLight(vec3 d){
 vec2 uv=d.xy*6.+d.z*vec2(4.,3.);
 float f=fractal(uv);
 float cloud=fractal(uv*2.+f*3.);
 float w=exp(-abs(d.y-.32*d.x-.23+.18*f)*5.);
 vec3 col=vec3(.001,.003,.011)+mix(vec3(.025,.09,.22),vec3(.35,.08,.14),cloud)*w*smoothstep(.16,.85,f)*cloud;
 col+=stars(d,288.,.955)+stars(d,98.,.98);
 return col;
 }
 float diskTime(){return time;}
 ${DISK}
 vec3 cosmosLight(vec3 d){
 vec3 axis=normalize(DEEP_SPACE == 1 ? vec3(0.,.129,-1.) : vec3(.273,.084,-1.));
 return horizonLight(d,axis,DEEP_SPACE == 1 ? .14 : .085);
 }
 vec3 planet(vec3 n,vec3 d,float depth){
 vec3 sun=normalize(vec3(.78*cos(time*.005),.38,.62*sin(time*.005)-.11));
 float mu=dot(n,sun);
 float day=smoothstep(-.16,.23,mu);
 vec2 p=vec2(atan(n.x,n.y),asin(clamp(n.z,-1.,1.)))*vec2(5.,6.)+vec2(31.,9.);
 float ridge=fractal(p*7.);
 float land=fractal(p+ridge*.67)+.065*(fractal(p*30.)-.5);
 vec3 water=mix(vec3(.002,.022,.086),vec3(.005,.255,.36),smoothstep(.4,.54,land));
 float spec=pow(max(0.,dot(reflect(d,n),sun)),45.);
 water+=vec3(1.,.77,.45)*spec*.52;
 vec3 rock=mix(vec3(.036,.098,.088),vec3(.39,.26,.16),smoothstep(.34,.67,ridge));
 rock*=.54+.78*fractal(p*98.);
 vec3 ground=mix(water,rock,smoothstep(.528,.535,land));
 vec2 wind=p*4.+time*.009;float vortex=exp(-length(p-vec2(29.,14.))*.85)*2.6;wind=mat2(cos(vortex),sin(vortex),-sin(vortex),cos(vortex))*(wind-vec2(116.,56.))+vec2(116.,56.);
 float storm=fractal(wind*.45);
 wind+=vec2(storm*4.,sin(wind.x*.52+storm*3.)*.5);
 float cover=fractal(wind*vec2(1.1,2.4))+.36*(storm-.5);
 float mist=smoothstep(.36,.69,cover);
 float detail=fractal(wind*17.);
 vec3 cloud=mix(vec3(.29,.39,.56),vec3(1.,.98,.93),smoothstep(.2,.79,cover*.5+.5*detail));
 vec3 col=mix(ground*(1.-.52*mist),cloud,smoothstep(.45,.7,cover+.14*(detail-.5)));
 col*=vec3(.019,.043,.08)+day*(.22+.93*max(mu,0.));
 float rim=exp(-depth*7.);
 col+=mix(vec3(.07,.29,1.),vec3(.26,.72,1.),day)*rim*1.65;
 col+=vec3(1.,.38,.12)*exp(-abs(mu)*14.)*(rim+.06);
 return col;
 }
 void main(){
 vec3 d=normalize(ray);
 vec3 c=normalize(vec3(-.12,-1.,-.38));
 float t=dot(c,d),h=t*t-.18;
 vec3 col;
 if(DEEP_SPACE == 0 && t>0.&&h>0.){
 vec3 n=normalize(d*(t-sqrt(h))-c);
 col=planet(n,d,sqrt(h));
 }else{
 col=cosmosLight(d);
 if(DEEP_SPACE == 0 && t>0.)col+=vec3(.07,.45,1.)*(exp(-abs(h)*53.)+.13*exp(-abs(h)*13.));
 }
 col=mix(vec3(.16,.48,.85)+.22*d.y,col,smoothstep(.0,.8,alt));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
  });
  const sky = new T.Mesh(new T.SphereGeometry(950, 32, 20), material);
  sky.renderOrder = -100;
  return sky;
}
