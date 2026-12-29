// Consume a real wire layout so prediction, targeting and geometry stay aligned.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {CampaignField} from "../js/harbor-collision.js";
import {elevation,unproject} from "../js/model-map.js";
import {terrainMesh} from "../js/model-mesh.js";

const layouts=JSON.parse(execFileSync("python",["-B","-c",[
  "import harbor, json, model_terrain",
  "variants = [{}, *({k:v[i] for k,v in model_terrain.CONTROLS.items()} for i in [1,2])]",
  "print(json.dumps([harbor.layout(chart=harbor.model_chart(v)) for v in variants]))"
].join("\n")],{encoding:"utf8",windowsHide:true,cwd:new URL("../",import.meta.url)}));

for(const layout of layouts){
  const world=layout[7], {planes}=world.model;
  assert.equal(world.island,"model");
  assert.equal(world.camps.length,0);
  assert.equal(world.collision.length,1);
  assert(!("ship" in world));
  const field=new CampaignField(world.collision[0]);
  const {buffer,count}=terrainMesh(layout);
  assert(buffer.every(Number.isFinite));
  assert(count>0 && count%3===0 && buffer.length>count*8 && buffer.length%24===0);
  let stairs=0;
  for(const [[p,q,r,s],a,b,c] of planes){
    if(!a&&!b)continue;
    stairs++;
    for(let i=1;i<20;i++){
      const sample=k=>((p[k]+s[k])*(20-i)+(q[k]+r[k])*i)/40;
      const x=sample(0),y=sample(1),z=elevation(planes,x,y);
      assert(field.walk(x,y));
      assert(Math.abs(z-a*x-b*y-c)<.01);
      assert(Math.abs(unproject(planes,x,y-z)-y)<.01);
    }
  }
  assert.equal(stairs,6);
}
console.log("Model Map mesh, walkability and aiming passed at default and both slider limits.");
