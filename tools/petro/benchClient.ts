import {InstancedMesh,Mesh,Vector3} from "three";
import {Pipes} from "../../src/client/pipes/Pipes";
import type {MachineState,PipeState} from "../../src/shared/net/protocol";
import {petroRig} from "../../tests/support/petro/rig";

// Count resident geometry buffers and draw groups, independent of GPU, shadows and frustum.
export function grid(n:number,eye?:Vector3){
const pipes=new Map<number,MachineState>();
const lines:PipeState[]=[];
const rig=petroRig();
for(let i=0;i<n;i++){
 const a=rig.put("pipe_support"),b=rig.put("pipe_support");
 a.x=b.x=(i%50)*16;
 a.z=Math.floor(i/50)*32;
 b.z=a.z+16;
 pipes.set(a.id,a);pipes.set(b.id,b);
 lines.push({id:i,a:a.id,b:b.id,flow:1,cost:8,length:16,grade:3,fluid:"crude"});
}
const p=new Pipes({height:()=>0},id=>pipes.get(id),eye);
p.set(lines);
p.update(0);
if(p.laid.size!==n)throw Error("missing runs");
return p;
}
if(import.meta.main)for(const n of [50,250,500,2500])for(const lod of [false,true]){
const p=grid(n,lod?new Vector3():undefined);
const buffers=new Set<ArrayBufferLike>();
let calls=0,triangles=0;
p.group.traverseVisible(m=>{
 if(!(m instanceof Mesh))return;
 const geo=m.geometry;
 calls+=Array.isArray(m.material)?geo.groups.length:1;
 triangles+=(geo.index?.count??geo.attributes.position.count)/3*(m instanceof InstancedMesh?m.count:1);
 for(const a of Object.values(geo.attributes) as {array:Float32Array}[])buffers.add(a.array.buffer);
 if(geo.index)buffers.add(geo.index.array.buffer);
 if(m instanceof InstancedMesh){buffers.add(m.instanceMatrix.array.buffer);if(m.instanceColor)buffers.add(m.instanceColor.array.buffer);}
});
console.log({n,lod,calls,triangles,MiB:([...buffers].reduce((s,b)=>s+b.byteLength,0)/1048576).toFixed(2)});
p.remove([...p.laid.keys()]);p.update(0);
Bun.gc(true);
}
