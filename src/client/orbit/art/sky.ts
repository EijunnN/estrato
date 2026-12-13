import * as T from "three";

// Directional star field, atmospheric limb and accretion disc stay at optical infinity.
export function cosmos() {
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { time: { value: 0 }, alt: { value: 1 } },
    vertexShader: `varying vec3 ray;
 void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
 varying vec3 ray;
 uniform float time,alt;
 float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 float noise(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 vec2 k=vec2(1,0);
 return mix(mix(mix(hash(i),hash(i+k.xyy),f.x),mix(hash(i+k.yxy),hash(i+k.xxy),f.x),f.y),
 mix(mix(hash(i+k.yyx),hash(i+k.xyx),f.x),mix(hash(i+k.yxx),hash(i+1.),f.x),f.y),f.z);}
 float fb(vec3 p){return noise(p)*.5+noise(p*2.1)*.25+noise(p*4.3)*.135+noise(p*9.)*.075+noise(p*20.)*.04;}
 void main(){
 vec3 d=normalize(ray),axis=normalize(vec3(.42,.28,-1.));
 float neb=fb(d*4.+19.);
 vec3 col=vec3(.002,.004,.016)+vec3(.18,.045,.24)*pow(neb,3.)+vec3(.01,.08,.17)*smoothstep(.5,.85,neb);
 vec3 u=d*410.;float star=hash(floor(u));
 col+=smoothstep(.997,1.,star)*(1.-smoothstep(.05,.54,length(fract(u)-.5)))*2.;
 vec3 right=normalize(cross(axis,vec3(.15,1,0)));
 vec2 p=vec2(dot(d,right),dot(d,cross(right,axis)));
 float r=length(p);
 if(dot(d,axis)>0.){
 float band=abs(p.y)-.086*exp(-abs(p.x)*13.);
 float ring=exp(-abs(r-.113)*137.);
 float dust=fb(vec3(r*86.,p.y*320.,time*.014));
 col+=vec3(1.,.28,.08)*(ring*2.+.08*exp(-r*4.)+exp(-abs(band)*78.)*(1.-smoothstep(.08,.53,r))*dust*4.);
 col*=smoothstep(.101,.112,r);
 }
 vec3 c=normalize(vec3(-.14,-1.,-.61));
 float t=dot(c,d),h=t*t-.16;
 if(t>0.){
 col+=vec3(.07,.48,1.)*exp(-abs(h)*68.);
 if(h>0.){
 vec3 n=normalize(d*(t-sqrt(h))-c);
 float lit=smoothstep(-.3,.4,dot(n,normalize(vec3(cos(time*.006),.3,sin(time*.006)))));
 vec3 v=n*5.+vec3(time*.001,7.,3.);
 float land=fb(v);
 vec3 ocean=mix(vec3(.002,.034,.14),vec3(.02,.29,.39),smoothstep(.33,.55,land));
 vec3 ground=mix(ocean,mix(vec3(.07,.18,.12),vec3(.51,.35,.22),land),smoothstep(.54,.56,land));
 float clouds=smoothstep(.49,.72,fb(v*2.3+n.yzx+time*.002));
 col=mix(ground,vec3(.88,.94,1.),clouds)*(.09+lit)+vec3(.11,.42,.98)*exp(-sqrt(h)*6.);
 }}
 col=mix(vec3(.16,.48,.85)+.22*d.y,col,smoothstep(.0,.8,alt));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
  });
  const sky = new T.Mesh(new T.SphereGeometry(950, 32, 20), material);
  sky.renderOrder = -100;
  return sky;
}
