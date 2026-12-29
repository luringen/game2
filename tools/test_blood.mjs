import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {BloodSystem,capacity,profile} from "../js/blood.js";
import {beginPoses,bodySample,poseContact,recordPose} from "../js/blood-pose.js";
import {profiles,rigFor} from "../js/captain-motion.js";
import {rangerRig} from "../js/relic-motion.js";
import {combat} from "../js/combat-rules.js";

const b=new BloodSystem(),owner={id:"caster",look:{key:"jarl"},x:55,y:200};
const f={id:"victim",x:300,y:200,maxHp:118,hero:{buff:[0,0]}};
const g={player:owner,fighters:[owner,f],time:3,detail:3};
const view=()=>b.begin(g,0,0,750,450);
const fx=(114<<9)|(97<<17);
const m={id:f.id,attacker:owner.id,hp:78,source:"sniper",fx};
const burst=(n=40,changes={})=>{
  b.clear();view();
  b.hurt(g,f,{...m,...changes},n);
  return b.drops.n;
};
assert.equal(burst(0),0);
assert.equal(burst(10,{soaked:2}),0);
assert.equal(burst(15,{attacker:f.id}),0);
f.hero.hidden=true;
assert.equal(burst(),0);
f.hero.hidden=false;
f.x=2000;
assert.equal(burst(),0);
f.x=300;
const light=burst(4),normal=burst();
assert(light<normal);
assert(burst(40,{fx:fx|256})>normal);
assert(burst(40,{hp:0})>normal);
assert(burst(40,{source:"jarlbeam"})<normal);
const levels=[];
for(let i=0;i<4;i++){b.setLevel(i);levels.push(burst())}
assert.equal(levels[0],0);
assert(levels[1]<levels[2]&&levels[2]<levels[3]);

for(const hero of Object.keys({...combat.profiles,...combat.variants})){
  owner.look.key=hero;
  for(const slot of ["r","a","q","e","thunder","beam","magic","legend_ultimate","salvo",
    "shockwave","buck","twister","rift_q","rift_e","rift_move","rift_r","prison","escape",
    "undertow","repulsion","phantom","ambush","cinderfall","shadebolt","shared"]){
    assert.equal(profile(hero,slot,true),profile(hero,hero+slot,true));
    for(let i=0;i<256;i+=32){
      const count=burst(25,{source:hero+slot,fx:fx+i});
      assert(count>0);
      const p=b.drops.items[0];
      assert.equal(p.x,f.x-14);
      assert(Math.abs(p.y-.86*p.z-(f.y-31))<.001);
      assert(Number.isFinite(p.dx+p.dy+p.arc+p.spin)&&p.end>g.time);
      if(slot==="r")assert(p.dx*Math.cos(i*Math.PI/128)+p.dy*Math.sin(i*Math.PI/128)>0);
      const d=b.marks.items[0];
      assert.equal(d.born,p.end);
      assert.equal(d.x,p.x+p.dx);
      assert.equal(d.y,p.y+p.dy);
      assert(d.end-d.born>=8&&d.end-d.born<=15&&d.tile>=0&&d.tile<9);
    }
  }
}

f.hero.buff[1]=.375;
burst();
const air=b.drops.items[0];
assert(Math.abs(air.y-.86*air.z-(f.y-31-62))<.001);
g.port={stage:0};
g.portCollision=[{contains:()=>true,blocked:()=>true}];
g.harborActors=new Map([[8,{x:300,y:200,height:94}]]);
const hit={target:8,x:305,y:205,n:30,slot:"r",cap:120,fx};
b.clear();view();
b.impact(g,owner,{...hit,n:0});b.impact(g,owner,{...hit,soaked:15});
assert.equal(b.drops.n,0);
b.impact(g,owner,hit);
assert(b.drops.n>0);
assert.equal(b.marks.n,0);
g.portCollision[0].blocked=()=>false;
for(let i=0;i<60;i++){
  for(let j=0;j<90;j++)b.impact(g,owner,hit);
  assert(b.drops.n+b.marks.n<=capacity);
  g.time+=.04;view();
}
assert(b.marks.n>0);
g.time+=1;view();
assert.equal(b.drops.n,0);
g.time+=16;view();
assert.equal(b.marks.n,0);
b.setLevel(0);b.impact(g,owner,hit);
assert.equal(b.drops.n+b.marks.n,0);

// Project every playable rig in eight directions, including the current
// Moonclaw and Juggernaut bodies. No GPU readback or baked weapon geometry.
const rigs={jarl:"tempest",rift:"moonclaw",king:"shadowform"};
const ctx={getTransform:()=>({inverse:()=>({a:1,b:0,c:0,d:1,e:0,f:0})})};
const screen={a:1.85,d:1.85,b:0,c:0,e:100,f:290};
for(const key of Object.keys({...combat.profiles,...combat.variants})){
  const name=rigs[key]??key,model=profiles[name]??{};
  const path=new URL("../img/"+(model.asset??name)+".json",import.meta.url);
  const {parts:[part],anchors,skeleton}=JSON.parse(readFileSync(path,"utf8"));
  const sample=bodySample(Buffer.from(part.vertices,"base64"),part);
  const move=key==="shadowgem"?rangerRig(anchors,skeleton):rigFor(anchors,model,skeleton);
  const actor={x:100,y:300,look:{key},stride:0,runWeight:0,gait:0,walkX:0,walkY:0};
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    Object.assign(actor,{stride:i*.9,gait:i%2,runWeight:i%2,walkX:Math.cos(a),walkY:Math.sin(a),angle:a});
    const {pose}=move(actor,i*.125,a);
    beginPoses(ctx,true,i);
    recordPose(ctx,actor,screen,sample,pose,a,model.bodyScale??1,1);
    const hit=poseContact(actor,i,0,-34);
    assert(hit&&Math.hypot(hit.hitX,hit.hitY+34)<35,key+" missing a torso contact at "+i);
    assert.equal(poseContact(actor,i+1,0,0),null);
  }
}
console.log("Impact profiles, contacts, visibility, lifetimes and burst budgets OK");
