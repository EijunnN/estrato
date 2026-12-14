import * as T from "three";
import { ITEMS } from "../../../shared/data/items";
import type { rocks } from "../../../shared/orbit/model";

type Rock = ReturnType<typeof rocks>[number];
function crust(p: T.Vector3, id: number) {
  const { x, y, z } = p;
  let a = 0.9 + 0.094 * Math.sin(3 * x + id) * Math.cos(y * 4.2) + 0.069 * Math.sin(z * 6 - y * 2);
  for (let j = 1; j <= 5; j++) {
    const f = 5 * 2 ** j;
    a += (Math.sin(x * f + id) * Math.cos(z * f * 0.88 + 1.7) * Math.sin(y * f * 1.09) * 0.105) / j;
  }
  return Math.min(1.085, a);
}
export function asteroid(r: Rock) {
  const tint = new T.Color(ITEMS[r.ore].color);
  const geo = new T.IcosahedronGeometry(1, 11);
  const pos = geo.attributes.position!,
    colors = [];
  const v = new T.Vector3(),
    color = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const a = crust(v, r.id);
    const vein = Math.abs(Math.sin(v.x * 13 + v.y * 19 + v.z * 7 + a * 7));
    color
      .setHex(0x514946)
      .lerp(tint, 0.07 + 0.15 * vein)
      .multiplyScalar(0.34 + 1.7 * Math.max(0, a - 0.68));
    if (vein < 0.13) color.lerp(tint, 0.49);
    colors.push(color.r, color.g, color.b);
    v.multiplyScalar(a * r.radius);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.89, flatShading: true });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 localRock;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nlocalRock=position;");
    shader.fragmentShader =
      `varying vec3 localRock;
 float randomStone(vec3 p){
 p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
 }
 float grit(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 vec2 k=vec2(1,0);
 return mix(mix(mix(randomStone(i),randomStone(i+k.xyy),f.x),mix(randomStone(i+k.yxy),randomStone(i+k.xxy),f.x),f.y),
 mix(mix(randomStone(i+k.yyx),randomStone(i+k.xyx),f.x),mix(randomStone(i+k.yxx),randomStone(i+1.),f.x),f.y),f.z);
 }
 ` +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 float mineral=grit(localRock*1.7)*.56+grit(localRock*6.)*.3+grit(localRock*19.)*.14;
 diffuseColor.rgb*=.25+1.47*smoothstep(.26,.82,mineral);
 diffuseColor.rgb+=.17*pow(mineral,6.);
 `,
      );
  };
  const rock = new T.Mesh(geo, mat);
  rock.position.copy(r);
  const gems = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshStandardMaterial({
      color: tint,
      emissive: tint,
      emissiveIntensity: 0.41,
      metalness: 0.25,
      roughness: 0.28,
    }),
    48,
  );
  const pose = new T.Object3D();
  for (let i = 0; i < 48; i++) {
    const j = Math.floor(i / 3),
      k = i % 3;
    v.set(Math.sin(j * 13 + k * 0.05), Math.cos(j * 83 + k * 0.055), Math.cos(j * 43)).normalize();
    pose.position.copy(v).multiplyScalar(r.radius * crust(v, r.id));
    pose.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v);
    pose.rotateZ(0.34 * (k - 1));
    pose.scale.set(0.29, 0.48 + 0.34 * k, 0.26);
    pose.updateMatrix();
    gems.setMatrixAt(i, pose.matrix);
  }
  rock.add(gems);
  return rock;
}
