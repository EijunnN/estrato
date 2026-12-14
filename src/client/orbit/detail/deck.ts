import * as T from "three";

// A repeated service panel with chamfered seams, fasteners, drains and inset strips.
function tiles() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext("2d")!;
  function rect(x: number, y: number, w: number, h: number, color: string, r = 0) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  }
  rect(0, 0, 1024, 1024, "#0d161e");
  function plate(x: number, y: number, w: number, h: number, paint: string) {
    rect(x, y, w, h, "#182632", 13);
    rect(x + 2, y + 2, w - 4, h - 5, "#a3b2c5", 12);
    rect(x + 4, y + 5, w - 8, h - 9, paint, 11);
    for (const j of [x + 14, x + w - 14])
      for (const k of [y + 15, y + h - 15]) {
        rect(j - 5, k - 4, 10, 10, "#9aabc1", 5);
        rect(j - 5, k - 6, 10, 10, "#263244", 5);
      }
  }
  for (let i = 0; i < 4; i++) {
    const y = i * 256;
    for (const s of [0, 1]) {
      const x = s * 876;
      plate(x, y, 148, 255, "#435466");
      rect(x + 27, y + 12, 94, 231, "#151d27", 5);
      for (let j = 0; j < 18; j++) rect(x + 30, y + 17 + j * 12, 88, 6, "#445163", 2);
    }
    for (let j = 0; j < 2; j++) {
      const x = 152 + j * 360;
      plate(x, y, 359, 255, (i + j) % 3 ? "#657688" : "#596979");
      rect(x + 137, y + 12, 86, 10, "#263446", 3);
      rect(x + 141, y + 15, 78, 4, "#091627");
      rect(x + 47, y + 227, 85, 3, "#344556");
      for (let k = 0; k < 7; k++) rect(x + 48 + k * 11, y + 209, 6, 12, "#a0adbe");
    }
  }
  for (const x of [168, 845]) {
    rect(x, 0, 10, 1024, "#eea34b");
    for (let j = 0; j < 4; j++) rect(x - 6, j * 256 + 118, 22, 18, "#232d39");
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}
export function walkway() {
  const mat = new T.ShaderMaterial({
    uniforms: { tiles: { value: tiles() } },
    vertexShader: `
varying vec3 p;
void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec3 p;
uniform sampler2D tiles;
void main(){
 vec2 g=p.xz;
 vec2 q=abs(g);
 vec2 u=(q.x>q.y?g.yx:g)/6.+.5;
 vec3 base=texture2D(tiles,u).rgb;
 vec2 nearDesk=max(abs(q-10.)-vec2(2.5,1.05),0.);
 float dist=length(nearDesk);
 float trim=min(q.x,q.y);
 float edge=15.-max(q.x,q.y);
 float light=.32+.68*smoothstep(0.,2.,edge);
 float ao=.28+.72*smoothstep(.05,1.65,dist);
 float lane=1.-smoothstep(1.78,1.84,trim);
 vec3 tint=mix(vec3(.39,.56,.78),vec3(.77,.93,1.),lane);
 vec3 color=base*light*ao*tint;
 float reflection=exp(-abs(trim-2.1)*2.9);
 color+=vec3(.02,.21,.34)*reflection*(.45+base.r);
 color+=vec3(.05,.14,.21)*exp(-dist*1.33);
 vec3 eye=normalize(cameraPosition-p);
 vec2 mirrored=p.xz-eye.xz*4.4/max(.001,eye.y);
 float strip=abs(mod(mirrored.y+3.,6.)-3.);
 color+=vec3(.13,.23,.29)*exp(-strip*1.85)*pow(1.-max(eye.y,0.),2.);
 color+=vec3(.04,.1,.19)*pow(1.-max(eye.y,0.),4.);
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
}`,
  });
  const plane = new T.PlaneGeometry(30, 30);
  plane.rotateX(-Math.PI / 2);
  plane.translate(0, 0.009, 0);
  return new T.Mesh(plane, mat);
}
