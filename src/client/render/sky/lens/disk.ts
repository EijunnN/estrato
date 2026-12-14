/** Thin equatorial disk. Radii are in Schwarzschild units, with the inner edge at the ISCO. */
export const DISK = /* glsl */ `
vec4 emittingDisk(float invR, vec2 az, float impact){
 if(invR<.032 || invR>.343)return vec4(0.);
 float R=1./invR;
 float edge=smoothstep(2.92,3.28,R)*(1.-smoothstep(12.,30.,R));
 // Differential rotation without an azimuth seam. Keep the radial striations coherent across frames.
 float a=diskTime()*2.6*pow(3./R,1.5);
 vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*az;
 float warp=noiseAt(q*1.4+R*.24)-.5;
 float radial=R+.28*warp;
 float grain=.51*noiseAt(vec2(radial*3.,q.x*3.+q.y))
            +.31*noiseAt(vec2(radial*11.,q.y*6.))
            +.18*noiseAt(vec2(radial*33.,q.x*9.));
 float boost=clamp(1./(1.+impact*.68*pow(invR,1.5)),.52,1.55);
 float heat=pow(3./R,1.68)*boost;
 float flux=edge*heat*boost*boost*(.16+6.*grain*grain*grain);
 vec3 tint=mix(vec3(1.,.112,.021),vec3(1.,.59,.24),smoothstep(.02,.65,heat));
 tint=mix(tint,vec3(.87,.94,1.),smoothstep(.66,1.38,heat));
 return vec4(tint*flux,edge*clamp(.22+heat*1.45,.22,.98));
}

// Trace in the plane through the eye, ray and centre. u = Rs/r obeys u'' = 1.5u² - u.
// Leapfrog in polar angle; intersect the disk only at its successive nodes in this plane.
vec3 horizonLight(vec3 d,vec3 axis,float size){
 float z=dot(d,axis);
 if(z<.35)return backgroundLight(d);
 vec3 right=normalize(cross(axis,vec3(-.16,1.,0.)));
 vec3 tangent=d-axis*z;
 float r=length(tangent);
 tangent/=max(.000001,r);
 vec2 e=vec2(dot(tangent,right),dot(tangent,cross(right,axis)));
 float b=max(.001,r/size);
 if(b>8.)return backgroundLight(d);
 float invImpact=1./(2.598076*b);
 const float stepA=.105;
 float u=0.,v=invImpact;
 float node=atan(.155,-e.y);
 vec4 disk=vec4(0.);
 vec3 bg=vec3(0.);
 for(int i=0;i<90;i++){
   float next=u+stepA*v;
   float angle=float(i)*stepA;
   if(node<=angle+stepA && node>=angle){
     float at=mix(u,next,(node-angle)/stepA);
     vec2 az=vec2(e.x*sin(node),cos(node));
     vec4 gas=emittingDisk(at,normalize(az),e.x/invImpact);
     disk+=gas*(1.-disk.a);
     node+=3.14159265;
   }
   if(next>1.)break;
   if(next<=0.){
     float angleOut=angle+stepA*u/max(.000001,u-next);
     vec3 outRay=normalize(axis*cos(angleOut)+tangent*sin(angleOut));
     bg=backgroundLight(normalize(mix(outRay,d,smoothstep(5.,8.,b))));
     break;
   }
   u=next;
   v+=stepA*u*(1.5*u-1.);
 }
 float edge=abs(b-1.);
 float width=size<.1 ? .011 : .007;
 vec3 ring=vec3(1.,.65,.31)*(.66*exp(-edge/width)+.14*exp(-edge*28.));
 vec3 haze=vec3(.16,.042,.012)*exp(-abs(e.y*b)*3.2)*smoothstep(.8,1.7,b)*exp(-.38*b);
 vec3 light=disk.rgb+ring*(1.-disk.a*.85)+haze;
 return bg*(1.-disk.a)+(1.-exp(-light*1.38));
}
`;
