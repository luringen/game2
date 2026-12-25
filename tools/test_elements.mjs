import assert from "node:assert/strict";
import {collectElements} from "../js/elements.js";
import {drakeMesh} from "../js/fire-drake.js";

const deck={camX:100,camY:50,halfW:590,halfH:350};
const mage={id:1,look:{key:"jarl"},hero:{wrath:2.7,beamLength:320,beamAim:.2},heroAt:1,x:24,y:16};
const drake={id:2,look:{key:"ember"},breath:{x:22,y:90,r:350,a:Math.PI,half:.873,
  start:.8,rays:Array(25).fill(224)}};
const wick={id:3,look:{key:"wick"},x:0,y:0,launches:[{id:20,count:7,at:.8,a:0,origin:{x:55,y:8}}]};
const g={time:1,battleAt:1,netId:1,detail:3,fighters:[mage,drake,wick],heroFX:[],
  battle:{zones:[[1,"thunder",150,85,128,.5],[2,"cinderfall",250,170,128,.2],[2,"cinderfall",2850,400,128,.6]],shots:[]}};
const collect=()=>collectElements(g,deck,([id,owner,,,x,y,a])=>({id,owner,x,y,a,source:g.fighters.find(f=>f.id===owner)}),2.4,.7);
g.battle.zones.push([1,"twister",131,73,74,.1,3.713,190,110],[1,"twister",4000,0,104,1,1]);
const funnels=collect().fields.filter(s=>s.element==="twister");
assert.equal(funnels.length,1);
assert.equal(funnels[0].r,74);
assert.equal(funnels[0].seed,3.713);
assert.ok(Math.abs(funnels[0].age-3.75)<1e-6);
assert.equal(funnels[0].x,131);
g.time+=.025;
assert.ok(Math.abs(collect().fields.find(s=>s.element==="twister").x-160.5)<.001);
g.time=1;
g.battle.zones.splice(-2);
g.battle.shots.push([10,2,"ember","r",200,80,.2]);
assert.equal(collect().lances[0].element,"inferno");
g.battle.shots.pop();
const first=collect();
assert.deepEqual(first.fields.map(f=>f.element),["thunder","cinderfall","breath"]);
assert.equal(first.fields[0].age,-.5);
assert.equal(first.fields[0].enemy,false);
assert.equal(first.fields[1].enemy,true);
assert.equal(first.fields[2].sign,-1);
assert.deepEqual(first.fields[2].clip,drake.breath.rays);
assert.equal(first.rays.length,0);
mage.hero.wrath=2.35;
g.battle.shots=[[10,1,"jarl","r",540,145,0],[11,1,"jarl","a",440,145,0],
  ...Array.from({length:7},(_,i)=>[20+i,3,"wick","buck",200,8+20*i,i*.1])];
let live=collect();
assert.equal(live.rays[0].r,320);
assert.equal(live.rays[0].a,.2);
assert.equal(live.lances.length,1);
assert.equal(live.volleys.length,1);
assert.equal(live.volleys[0].n,7);
assert.equal(live.volleys[0].shots[0],145);
const farShots=[-27,0,27].map((deg,i)=>{
  const a=deg*Math.PI/180;
  return [20+i,3,"wick","buck",920*Math.cos(a),920*Math.sin(a),a];
});
const [far]=collectElements({...g,battle:{shots:farShots}},null,
  ([id,owner,,,x,y,a])=>({id,owner,x,y,a,source:wick}),2.4,.7).volleys;
assert.equal(far.n,3);
for(let i=0;i<far.n*4;i+=4){
  const {x,y,width,height}=far.frame;
  assert.ok(far.shots[i]+x>150&&far.shots[i]+x<width-40);
  assert.ok(Math.abs(far.shots[i+1])+50<Math.min(y,height-y));
}
g.battle.shots.pop();
g.battle.zones[1][5]=.05;
g.heroFX=[{kind:"cinderfall",id:2,x:250,y:170,r:128,start:1},
  {kind:"void",id:1,x:620,y:145,start:1},
  ...Array.from({length:5},()=>({kind:"impact",id:3,slot:"buck",x:211,y:4,start:1}))];
g.time=1.1;
live=collect();
assert.equal(live.volleys[0].n,6);
assert.deepEqual(live.fields.map(f=>f.element),["thunder","cinderfall","boltHit","soulHit","breath"]);
assert.ok(live.fields[1].age>0);
g.calm=true;
assert.equal(collect().lights.length,0);
g.time=1.8;mage.hero.wrath=0;
g.battle={zones:[],shots:[]};
assert.deepEqual(collect(),{fields:[],rays:[],lances:[],volleys:[],lights:[]});
assert.equal(drake.breath,null);
const head=drakeMesh();
assert.ok(head.every(Number.isFinite));
assert.equal(head.length%30,0);
assert.deepEqual(new Set(head.filter((_,i)=>i%10===9)),new Set([0,1]));
console.log("Elemental spells, clipping, channel timing, pellet batches, drake hinges and cleanup OK");
