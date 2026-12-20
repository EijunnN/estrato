import { trainRig } from "../../tests/support/trainRig";

// Isolate rail and truck simulation from power, production, replication and rendering.
for (const [stores, pairs] of [[1000,20],[5000,50],[10000,100]] as const) {
 const r=trainRig();
 const {machines,railway}=r.build;
 for(let i=0;i<stores;i++)machines.add("storage",i%100*12,300+Math.floor(i/100)*12,0,0,null);
 const sinks=[];
 for(let i=0;i<pairs*2;i++){
   const a=r.station(i*32,0,0,{items:{coal:3600},freight:{hub:true}});
   const b=r.station(i*32,128,0,{trainMode:"unload",freight:{hub:true}});
   a.powered=b.powered=true;
   a.freight={...a.freight,route:b.id};
   if(i%2) a.road={to:b.id,progress:0,cargo:{},returning:false,cost:32,delivered:0};
   else {
    const p=r.pillar(a.x,44),q=r.pillar(a.x,84);
    r.join(a,p);
    r.join(p,q);
    r.join(q,b);
    railway.trains.deploy(a).cars=2;
   }
   sinks.push(b);
 }
 const ms:number[]=[];
 for(let i=-200;i<1000;i++){
   const start=performance.now();
   railway.tick(.05);
   if(i>=0)ms.push(performance.now()-start);
 }
 ms.sort((a,b)=>a-b);
 const delivered=sinks.map(b=>b.items.coal??0);
 if(delivered.some(n=>!n))throw new Error("Missing delivery");
 console.log({stores,pairs,p50:ms[499],p95:ms[949],max:ms[999],delivered:delivered.reduce((a,b)=>a+b,0)});
}
