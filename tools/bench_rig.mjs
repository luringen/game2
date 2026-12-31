// Use a clean checkout of the reference revision for exact pose comparison.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {watchRig} from "../js/watch-rig.js";

const guards=["lizard","jade","feline","frostguard"];
const data=guards.map(name=>JSON.parse(readFileSync(new URL("../img/harbor/"+name+".json",import.meta.url))));
const reference=process.argv[2]&&await import(pathToFileURL(resolve(process.argv[2],"js/watch-rig.js")));
for(const build of [reference?.watchRig,watchRig]){
  if(!build)continue;
  const times=[];
  for(let i=0;i<5;i++){
    const start=performance.now();
    data.map(d=>build(d));
    times.push(+(performance.now()-start).toFixed(2));
  }
  console.log(build===watchRig?"current":"reference",times);
}
if(reference)for(const [index,guard] of data.entries()){
  const before=reference.watchRig(guard),after=watchRig(guard);
  for(let i=0;i<1000;i++){
    const a={step:i*.01,run:Math.sin(i*.007)**2,seed:.3,actionTime:(i%150-90)*.01,blocked:i%10===0},b={...a};
    assert.deepEqual(before(a,i/120,false),after(b,i/120,false));
    assert.deepEqual(a.muzzle,b.muzzle);
  }
  console.log(guards[index],"1000 identical poses");
}
